const express = require('express');
const crypto = require('crypto');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

const computeCouponStatus = (c) => {
  const now = new Date();
  if (!c.isActive) return 'Deactivated';
  if ((c.usedCount || 0) >= (c.usageLimit || 1)) return 'Used';
  if (new Date(c.validUntil) < now) return 'Expired';
  if (c.validFrom && new Date(c.validFrom) > now) return 'Scheduled';
  return 'Active';
};

const generateUniquePersonalCode = async (customerName, discountValue) => {
  const base =
    (customerName || 'CHILLI')
      .replace(/[^a-zA-Z]/g, '')
      .slice(0, 6)
      .toUpperCase() || 'CHILLI';
  const valPart = Math.round(Number(discountValue) || 10);

  const primaryCandidate = `${base}${valPart}`;
  if (!(await Coupon.exists({ code: primaryCandidate }))) {
    return primaryCandidate;
  }

  for (let i = 0; i < 10; i++) {
    const suffix = crypto.randomInt(10, 99);
    const candidate = `${base}${valPart}${suffix}`;
    if (!(await Coupon.exists({ code: candidate }))) {
      return candidate;
    }
  }
  return `CE${Date.now().toString().slice(-6)}`;
};

// CUSTOMER: Get ONLY my personal coupons (never leaks other customers' coupons)
router.get('/my', protect, async (req, res, next) => {
  try {
    const coupons = await Coupon.find({
      couponScope: 'personal',
      assignedTo: req.user._id,
    })
      .select('-adminNote')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = coupons.map((c) => ({
      ...c,
      computedStatus: computeCouponStatus(c),
    }));

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: Validate coupon (strict ownership check for personal coupons)
router.post('/validate', protect, async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ message: 'Please enter a coupon code.' });
    }

    const coupon = await Coupon.findOne({ code: cleanCode, isActive: true });
    if (!coupon) return res.status(404).json({ message: 'Invalid or inactive coupon code' });

    if (coupon.couponScope === 'personal' || coupon.assignedTo) {
      if (!coupon.assignedTo || coupon.assignedTo.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'This coupon is not valid for your account.' });
      }
    }

    const now = new Date();
    if (coupon.validFrom && new Date(coupon.validFrom) > now) {
      return res.status(400).json({ message: 'Coupon is not active yet' });
    }
    if (new Date(coupon.validUntil) < now) {
      return res.status(400).json({ message: 'Coupon has expired' });
    }
    if (coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ message: 'Coupon usage limit reached' });
    }
    if (Number(subtotal) < coupon.minOrderAmount) {
      return res.status(400).json({ message: `Minimum order amount ₹${coupon.minOrderAmount} required` });
    }

    const discount =
      coupon.discountType === 'percentage'
        ? Math.min((Number(subtotal) * coupon.discountValue) / 100, coupon.maxDiscount || 500)
        : Math.min(coupon.discountValue, Number(subtotal));

    res.json({
      coupon: {
        _id: coupon._id,
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderAmount: coupon.minOrderAmount,
        maxDiscount: coupon.maxDiscount,
        validFrom: coupon.validFrom,
        validUntil: coupon.validUntil,
        couponScope: coupon.couponScope,
        allowStacking: coupon.allowStacking,
      },
      discount: Math.round(discount),
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Get all coupons (supports ?scope=personal|public)
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.scope === 'personal' || req.query.scope === 'public') {
      filter.couponScope = req.query.scope;
    }
    if (req.query.customerId) {
      filter.assignedTo = req.query.customerId;
    }
    const coupons = await Coupon.find(filter)
      .populate('assignedTo', 'name email phone customerId')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      coupons.map((c) => ({
        ...c,
        computedStatus: computeCouponStatus(c),
      }))
    );
  } catch (err) {
    next(err);
  }
});

// ADMIN: Create public or personalized customer coupon
router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    const isPersonal = payload.couponScope === 'personal' || Boolean(payload.assignedTo || payload.assignedCustomerId);

    if (isPersonal) {
      let customer = null;
      if (payload.assignedTo) {
        customer = await User.findById(payload.assignedTo);
      } else if (payload.assignedCustomerId) {
        customer = await User.findOne({ customerId: String(payload.assignedCustomerId).trim().toUpperCase() });
      }
      if (!customer || customer.role !== 'customer') {
        return res.status(404).json({ message: 'Selected customer account not found.' });
      }

      const rawCode = String(payload.code || '').trim().toUpperCase();
      const finalCode =
        !rawCode || rawCode === 'AUTO'
          ? await generateUniquePersonalCode(customer.name, payload.discountValue)
          : rawCode;

      if (await Coupon.exists({ code: finalCode })) {
        return res.status(409).json({ message: `Coupon code "${finalCode}" already exists.` });
      }

      const coupon = await Coupon.create({
        code: finalCode,
        description:
          payload.description ||
          `Exclusive personal reward (${payload.discountType === 'percentage' ? `${payload.discountValue}% OFF` : `₹${payload.discountValue} OFF`})`,
        discountType: payload.discountType || 'percentage',
        discountValue: Number(payload.discountValue),
        minOrderAmount: Number(payload.minOrderAmount ?? 0),
        maxDiscount: Number(payload.maxDiscount ?? 500),
        validFrom: payload.validFrom ? new Date(payload.validFrom) : new Date(),
        validUntil: new Date(payload.validUntil),
        usageLimit: Number(payload.usageLimit ?? 1),
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
        couponScope: 'personal',
        assignedTo: customer._id,
        assignedCustomerId: customer.customerId || '',
        adminNote: String(payload.adminNote || '').trim(),
        allowStacking: Boolean(payload.allowStacking),
        createdBy: req.user._id,
      });

      const discountText =
        coupon.discountType === 'percentage'
          ? `${coupon.discountValue}% OFF (up to ₹${coupon.maxDiscount})`
          : `₹${coupon.discountValue} OFF`;

      const notification = await Notification.create({
        user: customer._id,
        targetRole: 'customer',
        title: `New Personal Coupon: ${coupon.code}`,
        message: `You received an exclusive ${discountText} coupon (min order ₹${coupon.minOrderAmount}). Valid until ${new Date(
          coupon.validUntil
        ).toLocaleDateString('en-IN')}.`,
        type: 'coupon',
        link: '/profile?tab=coupons',
        metadata: {
          couponId: coupon._id,
          couponCode: coupon.code,
        },
      });

      const io = req.app.get('io');
      if (io) {
        io.to(`user:${customer._id.toString()}`).emit('notification:new', notification);
      }

      const populated = await Coupon.findById(coupon._id)
        .populate('assignedTo', 'name email phone customerId')
        .populate('createdBy', 'name')
        .lean();

      return res.status(201).json({
        ...populated,
        computedStatus: computeCouponStatus(populated),
      });
    }

    // Public coupon creation
    const coupon = await Coupon.create({
      ...payload,
      couponScope: 'public',
      createdBy: req.user._id,
    });
    res.status(201).json({
      ...coupon.toObject(),
      computedStatus: computeCouponStatus(coupon),
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Update / toggle active status of coupon
router.patch('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const allowed = ['isActive', 'validFrom', 'validUntil', 'usageLimit', 'minOrderAmount', 'maxDiscount', 'adminNote', 'description', 'allowStacking'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate('assignedTo', 'name email phone customerId')
      .populate('createdBy', 'name')
      .lean();
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    res.json({
      ...coupon,
      computedStatus: computeCouponStatus(coupon),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ message: 'Coupon deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
