const express = require('express');
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const Food = require('../models/Food');
const LoyaltyPoints = require('../models/LoyaltyPoints');
const RestaurantSettings = require('../models/RestaurantSettings');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');
const { streamOrderInvoice } = require('../utils/invoiceGenerator');

const router = express.Router();

const isRazorpayConfigured = () =>
  Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      !process.env.RAZORPAY_KEY_ID.includes('your_key_id') &&
      !process.env.RAZORPAY_KEY_SECRET.includes('your_razorpay')
  );

const getRazorpayInstance = () => {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

const haversineKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
};

const PIN_DISTANCE_MAP = {
  '801304': 1.2, // Daniyawan
  '801305': 3.2, // Shahjahanpur / nearby
  '803213': 4.6, // Fatuha / nearby NH-30A
  '801301': 5.5, // Bakhtiyarpur / nearby
  '803201': 7.2, // Barh / nearby
  '800007': 7.8,
  '800008': 7.6,
};

const estimateDistanceKm = async ({ street = '', city = '', pincode = '' }, settings) => {
  const restLat = settings.restaurantLat || 25.4385;
  const restLng = settings.restaurantLng || 85.2916;
  const cleanPin = String(pincode || '').trim();

  if (!street.trim() && PIN_DISTANCE_MAP[cleanPin] !== undefined) {
    return PIN_DISTANCE_MAP[cleanPin];
  }

  try {
    const query = [street, city, cleanPin, 'Bihar, India'].filter(Boolean).join(', ');
    if (query.length > 6 && typeof fetch === 'function') {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
        {
          headers: { 'User-Agent': 'ChilliExpressRestaurant/1.0' },
          signal: controller.signal,
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const dist = haversineKm(restLat, restLng, Number(data[0].lat), Number(data[0].lon));
          if (Number.isFinite(dist) && dist >= 0 && (PIN_DISTANCE_MAP[cleanPin] === undefined || dist <= 20)) {
            return dist;
          }
        }
      }
    }
  } catch {
    // fallback to PIN lookup below
  }

  if (PIN_DISTANCE_MAP[cleanPin] !== undefined) {
    return PIN_DISTANCE_MAP[cleanPin];
  }
  if (cleanPin.startsWith('8013')) return 3.5;
  if (cleanPin.startsWith('801') || cleanPin.startsWith('803')) return 5.5;
  if (cleanPin.startsWith('800')) return 7.5;
  return 12.0;
};

const DEFAULT_SLABS = [
  { minKm: 0, maxKm: 2, minOrderAmount: 199, label: '00–02 KM' },
  { minKm: 2, maxKm: 4, minOrderAmount: 299, label: '02–04 KM' },
  { minKm: 4, maxKm: 5, minOrderAmount: 399, label: '04–05 KM' },
  { minKm: 5, maxKm: 6, minOrderAmount: 499, label: '05–06 KM' },
  { minKm: 6, maxKm: 8, minOrderAmount: 599, label: '07–08 KM' },
];

const getDeliveryEvaluation = async ({ address = {}, subtotal = 0, orderType = 'Delivery' }, settings) => {
  if (orderType !== 'Delivery') {
    return {
      orderType,
      distanceKm: 0,
      slabLabel: 'Store Pickup / Dine-In',
      minOrderRequired: 0,
      deliveryCharge: 0,
      bulkDiscount: 0,
      isDeliverable: true,
      meetsMinOrder: true,
      message: 'No delivery charge or minimum order for Pickup / Dine-In.',
    };
  }

  const distanceKm = await estimateDistanceKm(address, settings);
  const maxKm = settings.maxDeliveryKm || 8;
  const slabs = Array.isArray(settings.deliverySlabs) && settings.deliverySlabs.length > 0
    ? settings.deliverySlabs
    : DEFAULT_SLABS;

  if (distanceKm > maxKm) {
    return {
      orderType,
      distanceKm,
      slabLabel: `Beyond ${maxKm} KM`,
      minOrderRequired: 0,
      deliveryCharge: settings.deliveryCharge ?? 40,
      bulkDiscount: 0,
      isDeliverable: false,
      meetsMinOrder: false,
      message: `Address is ~${distanceKm} KM away. Home delivery is available up to ${maxKm} KM from Daniyawan (Patna). Please choose Pickup.`,
    };
  }

  const matchedSlab =
    slabs.find((s) => distanceKm >= s.minKm && distanceKm <= s.maxKm) || slabs[slabs.length - 1];
  const minOrderRequired = matchedSlab ? matchedSlab.minOrderAmount : 199;
  const deliveryCharge = Number(settings.deliveryCharge ?? 40);
  const threshold = settings.bulkDiscountThreshold || 1500;
  const pct = settings.bulkDiscountPercent || 10;
  const bulkDiscount = subtotal >= threshold ? Math.round((subtotal * pct) / 100) : 0;
  const meetsMinOrder = subtotal >= minOrderRequired;

  return {
    orderType,
    distanceKm,
    slabLabel: matchedSlab?.label || `${distanceKm} KM`,
    minOrderRequired,
    deliveryCharge,
    bulkDiscount,
    isDeliverable: true,
    meetsMinOrder,
    message: meetsMinOrder
      ? `Delivery available (${distanceKm} KM). Minimum order ₹${minOrderRequired} met.`
      : `Minimum order for ${distanceKm} KM (${matchedSlab?.label}) is ₹${minOrderRequired}. Add ₹${minOrderRequired - subtotal} more to proceed.`,
  };
};

// POST /api/orders/calculate-delivery
router.post('/calculate-delivery', protect, async (req, res, next) => {
  try {
    const { address = {}, pincode = '', subtotal = 0, orderType = 'Delivery' } = req.body;
    const settings = (await RestaurantSettings.findOne()) || {};
    const evalResult = await getDeliveryEvaluation(
      { address: { ...address, pincode: pincode || address.pincode }, subtotal: Number(subtotal), orderType },
      settings
    );
    res.json({
      ...evalResult,
      razorpayConfigured: isRazorpayConfigured(),
      deliveryTimeLabel: settings.deliveryTimeLabel || '11 AM to 9 PM',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders - Place COD or initiate Razorpay order
router.post('/', protect, async (req, res, next) => {
  try {
    const {
      items,
      orderType = 'Delivery',
      tableNumber = '',
      deliveryAddress = {},
      couponCode = '',
      loyaltyPointsToRedeem = 0,
      paymentMethod = 'COD',
      specialInstructions = '',
      customerName,
      customerPhone,
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    const cleanPhone = String(customerPhone || req.user.phone || '').replace(/\s+/g, '');
    if (!/^(\+91)?[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    if (orderType === 'Delivery') {
      if (!deliveryAddress?.street?.trim() || !/^\d{6}$/.test(String(deliveryAddress?.pincode || '').trim())) {
        return res.status(400).json({ message: 'Please enter a valid delivery street address and 6-digit PIN code.' });
      }
    }

    const settings = (await RestaurantSettings.findOne()) || {
      gstPercent: 0,
      deliveryCharge: 40,
      maxDeliveryKm: 8,
      bulkDiscountThreshold: 1500,
      bulkDiscountPercent: 10,
    };

    // Recompute prices server-side from Food collection
    let subtotal = 0;
    const verifiedItems = [];
    for (const item of items) {
      const foodDoc = await Food.findById(item.food);
      if (!foodDoc || !foodDoc.isAvailable || foodDoc.isOutOfStock) {
        return res.status(400).json({ message: `${item.name || 'Item'} is currently unavailable or out of stock` });
      }
      const portion = item.portion || 'Regular';
      let basePrice = foodDoc.discountPrice > 0 ? foodDoc.discountPrice : foodDoc.price;
      if (portion === 'Half' && foodDoc.halfPrice > 0) {
        basePrice = foodDoc.halfPrice;
      } else if (portion === 'Full' && foodDoc.fullPrice > 0) {
        basePrice = foodDoc.fullPrice;
      }
      const customExtra = (item.customizations || []).reduce((acc, c) => acc + (Number(c.extraPrice) || 0), 0);
      const unitPrice = basePrice + customExtra;
      subtotal += unitPrice * Number(item.quantity);
      verifiedItems.push({
        food: foodDoc._id,
        name: portion !== 'Regular' ? `${foodDoc.name} (${portion})` : foodDoc.name,
        image: foodDoc.image,
        price: unitPrice,
        portion,
        quantity: Number(item.quantity),
        customizations: item.customizations || [],
        specialInstructions: item.specialInstructions || '',
      });
    }

    const deliveryEval = await getDeliveryEvaluation({ address: deliveryAddress, subtotal, orderType }, settings);
    if (!deliveryEval.isDeliverable) {
      return res.status(400).json({ message: deliveryEval.message });
    }
    if (!deliveryEval.meetsMinOrder) {
      return res.status(400).json({ message: deliveryEval.message });
    }

    let discountAmount = deliveryEval.bulkDiscount;
    let appliedCoupon = '';
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase(), isActive: true });
      if (coupon && new Date(coupon.validUntil) >= new Date() && subtotal >= coupon.minOrderAmount && coupon.usedCount < coupon.usageLimit) {
        if (coupon.discountType === 'percentage') {
          discountAmount += Math.min((subtotal * coupon.discountValue) / 100, coupon.maxDiscount || 500);
        } else {
          discountAmount += Math.min(coupon.discountValue, subtotal);
        }
        appliedCoupon = coupon.code;
      }
    }

    const user = await User.findById(req.user._id);
    let pointsUsed = 0;
    if (loyaltyPointsToRedeem > 0 && user.loyaltyPoints >= loyaltyPointsToRedeem) {
      pointsUsed = Math.min(Number(loyaltyPointsToRedeem), Math.floor(subtotal * 0.2));
      discountAmount += pointsUsed;
    }

    const taxableAmount = Math.max(0, subtotal - discountAmount);
    const gstAmount = Math.round((taxableAmount * (settings.gstPercent || 0)) / 100);
    const deliveryCharge = deliveryEval.deliveryCharge;
    const totalAmount = Math.max(1, Math.round(taxableAmount + gstAmount + deliveryCharge));

    const orderNumber = `CE-ORD-${Date.now().toString().slice(-6)}`;
    const isOnline = paymentMethod === 'Razorpay';

    const orderPayload = {
      orderNumber,
      user: req.user._id,
      customerName: customerName || req.user.name,
      customerPhone: cleanPhone,
      customerEmail: req.user.email,
      items: verifiedItems,
      orderType,
      tableNumber,
      deliveryAddress,
      subtotal,
      gstAmount,
      deliveryCharge,
      deliveryDistanceKm: deliveryEval.distanceKm,
      minOrderRequired: deliveryEval.minOrderRequired,
      bulkDiscountAmount: deliveryEval.bulkDiscount,
      discountAmount,
      couponCode: appliedCoupon,
      loyaltyPointsUsed: pointsUsed,
      loyaltyPointsEarned: Math.floor(totalAmount / 20),
      totalAmount,
      paymentMethod,
      paymentStatus: isOnline ? 'Paid' : 'Pending',
      status: 'Order Placed',
      specialInstructions,
      statusHistory: [
        {
          status: 'Order Placed',
          note: isOnline ? 'Razorpay payment verified & order placed' : 'Cash on Delivery order placed',
        },
      ],
    };

    if (isOnline) {
      const rzp = getRazorpayInstance();
      if (!rzp) {
        return res.status(400).json({
          message: 'Razorpay credentials are not configured in backend .env (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).',
        });
      }
      let razorpayOrder;
      try {
        razorpayOrder = await rzp.orders.create({
          amount: totalAmount * 100, // paise
          currency: 'INR',
          receipt: orderNumber,
        });
      } catch (rzpErr) {
        const desc = rzpErr?.error?.description || rzpErr?.message || 'Razorpay order creation failed';
        return res.status(502).json({
          message: `Razorpay Gateway Error: ${desc}. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env.`,
        });
      }

      const payment = await Payment.create({
        user: req.user._id,
        paymentFor: 'Order',
        amount: totalAmount,
        method: 'Razorpay',
        razorpayOrderId: razorpayOrder.id,
        status: 'Created',
        pendingOrderPayload: orderPayload,
      });

      return res.status(201).json({
        razorpayOrder,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
        paymentId: payment._id,
        orderNumber,
      });
    }

    // Cash on Delivery: create Order immediately with Pending payment status
    const order = await Order.create(orderPayload);

    await Payment.create({
      user: req.user._id,
      order: order._id,
      paymentFor: 'Order',
      amount: totalAmount,
      method: 'COD',
      status: 'Created',
    });

    if (appliedCoupon) {
      await Coupon.updateOne({ code: appliedCoupon }, { $inc: { usedCount: 1 } });
    }
    if (pointsUsed > 0) {
      user.loyaltyPoints -= pointsUsed;
      await LoyaltyPoints.create({ user: user._id, points: -pointsUsed, type: 'Redeemed', description: `Redeemed on ${orderNumber}`, order: order._id });
    }
    const earned = order.loyaltyPointsEarned;
    user.loyaltyPoints += earned;
    if (user.loyaltyPoints >= 1500) user.membershipTier = 'Platinum';
    else if (user.loyaltyPoints >= 500) user.membershipTier = 'Gold';
    await user.save();
    await LoyaltyPoints.create({ user: user._id, points: earned, type: 'Earned', description: `Earned on ${orderNumber}`, order: order._id });

    for (const it of verifiedItems) {
      await Food.findByIdAndUpdate(it.food, { $inc: { orderCount: it.quantity } });
    }

    await Notification.create({
      targetRole: 'admin',
      title: `New COD Order ${order.orderNumber}`,
      message: `${order.customerName} placed a ₹${order.totalAmount} COD order.`,
      type: 'order',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('order:new', order);

    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/verify-payment - Strict server-side Razorpay HMAC SHA256 verification & automatic Order creation
router.post('/verify-payment', protect, async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay verification parameters' });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || secret.includes('your_razorpay')) {
      return res.status(500).json({ message: 'Razorpay secret is not configured on server' });
    }

    // Prevent duplicate payment processing & duplicate order creation
    const existingVerified = await Payment.findOne({ razorpayPaymentId: razorpay_payment_id, status: 'Verified' });
    if (existingVerified) {
      return res.status(409).json({ message: 'Duplicate payment transaction detected' });
    }

    const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
    if (!payment) {
      return res.status(404).json({ message: 'Payment session not found' });
    }
    if (payment.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized payment verification attempt' });
    }
    if (payment.status === 'Verified' && payment.order) {
      const existingOrder = await Order.findById(payment.order);
      return res.status(409).json({ message: 'Order already created for this payment', order: existingOrder });
    }

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      payment.status = 'Failed';
      payment.failureReason = 'Invalid Razorpay signature';
      await payment.save();
      return res.status(400).json({ message: 'Payment signature verification failed' });
    }

    // Create Order automatically ONLY after signature verification succeeds
    const payload = payment.pendingOrderPayload;
    if (!payload) {
      return res.status(400).json({ message: 'Order payload missing or already processed' });
    }

    const order = await Order.create({
      ...payload,
      paymentMethod: 'Razorpay',
      paymentStatus: 'Paid',
      status: 'Order Placed',
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    payment.order = order._id;
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.razorpaySignature = razorpay_signature;
    payment.status = 'Verified';
    payment.pendingOrderPayload = null;
    await payment.save();

    if (order.couponCode) {
      await Coupon.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
    }

    const user = await User.findById(order.user);
    if (user) {
      if (order.loyaltyPointsUsed > 0) {
        await LoyaltyPoints.create({
          user: user._id,
          points: -order.loyaltyPointsUsed,
          type: 'Redeemed',
          description: `Redeemed on ${order.orderNumber}`,
          order: order._id,
        });
      }
      user.loyaltyPoints += order.loyaltyPointsEarned - order.loyaltyPointsUsed;
      if (user.loyaltyPoints >= 1500) user.membershipTier = 'Platinum';
      else if (user.loyaltyPoints >= 500) user.membershipTier = 'Gold';
      await user.save();
      await LoyaltyPoints.create({
        user: user._id,
        points: order.loyaltyPointsEarned,
        type: 'Earned',
        description: `Earned on ${order.orderNumber}`,
        order: order._id,
      });
    }

    for (const it of order.items) {
      await Food.findByIdAndUpdate(it.food, { $inc: { orderCount: it.quantity } });
    }

    await Notification.create({
      targetRole: 'admin',
      title: `New Online Order ${order.orderNumber}`,
      message: `${order.customerName} paid ₹${order.totalAmount} via Razorpay.`,
      type: 'order',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('order:new', order);

    res.json({ message: 'Payment verified and order created', order });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/payment-failed - Record failed/cancelled Razorpay attempt without creating an Order
router.post('/payment-failed', protect, async (req, res, next) => {
  try {
    const { razorpay_order_id, reason } = req.body;
    if (razorpay_order_id) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: razorpay_order_id, user: req.user._id },
        { status: 'Failed', failureReason: reason || 'Payment cancelled or failed by user' }
      );
    }
    res.json({ message: 'Payment failure recorded' });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:id/payment-failed (backward compatible)
router.post('/:id/payment-failed', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (order && order.user?.toString() === req.user._id.toString()) {
      order.paymentStatus = 'Failed';
      await order.save();
      await Payment.findOneAndUpdate(
        { order: order._id },
        { status: 'Failed', failureReason: req.body.reason || 'Payment cancelled or failed by user' }
      );
    }
    res.json({ message: 'Payment failure recorded' });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/my
router.get('/my', protect, async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id - Single order details for confirmation page
router.get('/:id', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const isOwner = order.user?.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    const payment = await Payment.findOne({ order: order._id });
    res.json({ order, payment });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id/invoice - Download PDF invoice
router.get('/:id/invoice', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    const isOwner = order.user?.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    streamOrderInvoice(order, res);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id/cancel - Customer cancels own order when permitted
router.patch('/:id/cancel', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.user?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You are not authorized to cancel this order' });
    }

    const cancellable = ['Order Placed', 'Confirmed', 'Pending', 'Placed'];
    if (!cancellable.includes(order.status)) {
      return res.status(400).json({
        message: `Order cannot be cancelled once it is ${order.status}. Please contact Customer Support.`,
      });
    }

    const reason = String(req.body.reason || 'Cancelled by customer').trim();
    order.status = 'Cancelled';
    order.cancellationReason = reason;
    order.statusHistory.push({ status: 'Cancelled', note: reason });
    await order.save();

    await Notification.create({
      targetRole: 'admin',
      title: `Order ${order.orderNumber} Cancelled`,
      message: `${order.customerName} cancelled order (${reason}).`,
      type: 'order',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('order:updated', order);
      io.to(`user:${order.user}`).emit('order:updated', order);
    }

    res.json(order);
  } catch (err) {
    next(err);
  }
});

// ADMIN / KITCHEN / STAFF: Get all orders
router.get('/', protect, authorize('admin', 'kitchen', 'staff'), async (req, res, next) => {
  try {
    const { status, search, date } = req.query;
    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { orderNumber: { $regex: q, $options: 'i' } },
        { customerName: { $regex: q, $options: 'i' } },
        { customerPhone: { $regex: q, $options: 'i' } },
      ];
    }
    if (date) {
      const start = new Date(date);
      if (!isNaN(start.getTime())) {
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setHours(23, 59, 59, 999);
        filter.createdAt = { $gte: start, $lte: end };
      }
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

const VALID_TRANSITIONS = {
  'Order Placed': ['Confirmed', 'Cancelled'],
  Pending: ['Confirmed', 'Cancelled'],
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Ready for Pickup', 'Out for Delivery', 'Cancelled'],
  'Ready for Pickup': ['Out for Delivery', 'Delivered', 'Cancelled'],
  Ready: ['Out for Delivery', 'Delivered', 'Cancelled'],
  'Out for Delivery': ['Delivered', 'Cancelled'],
  Delivered: [],
  Completed: [],
  Cancelled: [],
};

// ADMIN / KITCHEN / STAFF: Update order status with strict transition validation
router.patch('/:id/status', protect, authorize('admin', 'kitchen', 'staff'), async (req, res, next) => {
  try {
    const { status, note, rejectionReason } = req.body;
    if (!status) return res.status(400).json({ message: 'Status is required' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const allowedNext = VALID_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      return res.status(400).json({
        message: `Invalid status transition from "${order.status}" to "${status}".`,
      });
    }

    if (status === 'Cancelled' && req.user.role === 'admin' && rejectionReason) {
      order.cancellationReason = rejectionReason;
    }

    order.status = status;
    if ((status === 'Delivered' || status === 'Completed') && order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
    }
    order.statusHistory.push({
      status,
      note: rejectionReason || note || `Updated by ${req.user.name}`,
    });
    await order.save();

    await Notification.create({
      user: order.user,
      targetRole: 'customer',
      title: `Order ${order.orderNumber} ${status}`,
      message: `Your order status is now: ${status}`,
      type: 'order',
      link: '/my-orders',
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${order.user}`).emit('order:updated', order);
      io.to('role:admin').emit('order:updated', order);
    }
    res.json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
