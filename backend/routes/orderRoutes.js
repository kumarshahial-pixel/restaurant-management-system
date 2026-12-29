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
const CaptchaChallenge = require('../models/CaptchaChallenge');
const { protect, authorize } = require('../middleware/authMiddleware');
const { upload, uploadImage } = require('../utils/upload');
const { streamOrderInvoice, generateOrderInvoiceBuffer } = require('../utils/invoiceGenerator');
const { sendDeliveryReceiptEmail } = require('../utils/emailService');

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

const RESTAURANT_ORIGIN_LABEL = 'Chilli Express, New Bypass Road, NH-30A, Daniyawan, Patna, Bihar, India';

const PIN_COORDS_MAP = {
  '801304': { lat: 25.4385, lng: 85.2916 }, // Daniyawan
  '801305': { lat: 25.4622, lng: 85.2804 }, // Shahjahanpur
  '803213': { lat: 25.5082, lng: 85.3088 }, // Fatuha
  '801301': { lat: 25.4667, lng: 85.3333 }, // Nearby NH-30A
  '803201': { lat: 25.4833, lng: 85.7167 }, // Barh
  '800007': { lat: 25.5941, lng: 85.2215 }, // Patna City
  '800008': { lat: 25.5889, lng: 85.2111 }, // Patna
};

const fetchJsonWithTimeout = async (url, options = {}, timeoutMs = 5000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const geocodeAddress = async ({ street = '', city = '', state = '', pincode = '', lat, lng }) => {
  if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) !== 0 && Number(lng) !== 0) {
    return { lat: Number(lat), lng: Number(lng), geocodeSource: 'coordinates' };
  }

  const cleanPin = String(pincode || '').trim();
  const query = [street, city, state || 'Bihar', cleanPin, 'India'].filter(Boolean).join(', ');
  if (query.length < 5) {
    if (PIN_COORDS_MAP[cleanPin]) {
      return { ...PIN_COORDS_MAP[cleanPin], geocodeSource: 'pin_lookup' };
    }
    return null;
  }

  if (process.env.GOOGLE_MAPS_API_KEY) {
    const gData = await fetchJsonWithTimeout(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query)}&key=${encodeURIComponent(process.env.GOOGLE_MAPS_API_KEY)}`
    );
    const loc = gData?.results?.[0]?.geometry?.location;
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      return { lat: loc.lat, lng: loc.lng, geocodeSource: 'google_maps' };
    }
  }

  if (process.env.MAPBOX_ACCESS_TOKEN) {
    const mData = await fetchJsonWithTimeout(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?limit=1&country=IN&access_token=${encodeURIComponent(process.env.MAPBOX_ACCESS_TOKEN)}`
    );
    const center = mData?.features?.[0]?.center;
    if (Array.isArray(center) && center.length === 2) {
      return { lat: Number(center[1]), lng: Number(center[0]), geocodeSource: 'mapbox' };
    }
  }

  const nomData = await fetchJsonWithTimeout(
    `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(query)}`,
    { headers: { 'User-Agent': 'ChilliExpressRestaurant/1.0' } }
  );
  if (Array.isArray(nomData) && nomData.length > 0) {
    return { lat: Number(nomData[0].lat), lng: Number(nomData[0].lon), geocodeSource: 'nominatim' };
  }

  if (PIN_COORDS_MAP[cleanPin]) {
    return { ...PIN_COORDS_MAP[cleanPin], geocodeSource: 'pin_lookup' };
  }
  return null;
};

const getRoadDistance = async (restLat, restLng, destLat, destLng) => {
  // 1. Google Maps Distance Matrix (if configured)
  if (process.env.GOOGLE_MAPS_API_KEY) {
    const gData = await fetchJsonWithTimeout(
      `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${restLat},${restLng}&destinations=${destLat},${destLng}&mode=driving&units=metric&key=${encodeURIComponent(process.env.GOOGLE_MAPS_API_KEY)}`
    );
    const element = gData?.rows?.[0]?.elements?.[0];
    if (element?.status === 'OK' && element.distance?.value >= 0) {
      return {
        distanceKm: Number((element.distance.value / 1000).toFixed(2)),
        estimatedMinutes: Math.max(15, Math.round((element.duration?.value || 900) / 60) + 15),
        source: 'google_maps',
      };
    }
  }

  // 2. Mapbox Directions API (if configured)
  if (process.env.MAPBOX_ACCESS_TOKEN) {
    const mData = await fetchJsonWithTimeout(
      `https://api.mapbox.com/directions/v5/mapbox/driving/${restLng},${restLat};${destLng},${destLat}?overview=false&access_token=${encodeURIComponent(process.env.MAPBOX_ACCESS_TOKEN)}`
    );
    const route = mData?.routes?.[0];
    if (route && Number.isFinite(route.distance)) {
      return {
        distanceKm: Number((route.distance / 1000).toFixed(2)),
        estimatedMinutes: Math.max(15, Math.round((route.duration || 900) / 60) + 15),
        source: 'mapbox',
      };
    }
  }

  // 3. OSRM Road Routing Engine (OpenStreetMap actual road distance)
  const osrmData = await fetchJsonWithTimeout(
    `https://router.project-osrm.org/route/v1/driving/${restLng},${restLat};${destLng},${destLat}?overview=false`,
    { headers: { 'User-Agent': 'ChilliExpressRestaurant/1.0' } },
    5500
  );
  const osrmRoute = osrmData?.routes?.[0];
  if (osrmRoute && Number.isFinite(osrmRoute.distance)) {
    return {
      distanceKm: Number((osrmRoute.distance / 1000).toFixed(2)),
      estimatedMinutes: Math.max(15, Math.round((osrmRoute.duration || 900) / 60) + 15),
      source: 'osrm',
    };
  }

  return { distanceKm: null, estimatedMinutes: null, source: 'unavailable' };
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
      origin: RESTAURANT_ORIGIN_LABEL,
      destination: 'Store Pickup / Dine-In',
      distanceKm: 0,
      estimatedMinutes: 25,
      distanceSource: 'not_applicable',
      slabLabel: 'Store Pickup / Dine-In',
      minOrderRequired: 0,
      deliveryCharge: 0,
      bulkDiscount: 0,
      isDeliverable: true,
      meetsMinOrder: true,
      message: 'No delivery charge or minimum order for Pickup / Dine-In.',
    };
  }

  const restLat = settings.restaurantLat || 25.4385;
  const restLng = settings.restaurantLng || 85.2916;
  const coords = await geocodeAddress(address);

  if (!coords) {
    return {
      orderType,
      origin: RESTAURANT_ORIGIN_LABEL,
      destination: [address.street, address.city, address.pincode].filter(Boolean).join(', '),
      distanceKm: null,
      estimatedMinutes: null,
      distanceSource: 'geocode_failed',
      slabLabel: 'Location Needed',
      minOrderRequired: 0,
      deliveryCharge: null,
      bulkDiscount: 0,
      isDeliverable: false,
      meetsMinOrder: false,
      message: 'Unable to locate this delivery address. Please enter a complete address with 6-digit PIN or click "Use My Current Location".',
    };
  }

  const road = await getRoadDistance(restLat, restLng, coords.lat, coords.lng);
  if (road.distanceKm === null) {
    return {
      orderType,
      origin: RESTAURANT_ORIGIN_LABEL,
      destination: [address.street, address.city, address.pincode].filter(Boolean).join(', '),
      coords,
      distanceKm: null,
      estimatedMinutes: null,
      distanceSource: 'unavailable',
      slabLabel: 'Routing Unavailable',
      minOrderRequired: 0,
      deliveryCharge: null,
      bulkDiscount: 0,
      isDeliverable: false,
      meetsMinOrder: false,
      message: 'Road distance service is temporarily unreachable. Please try again or select Store Pickup.',
    };
  }

  const distanceKm = road.distanceKm;
  const maxKm = settings.maxDeliveryKm || 8;
  const slabs = Array.isArray(settings.deliverySlabs) && settings.deliverySlabs.length > 0
    ? settings.deliverySlabs
    : DEFAULT_SLABS;

  if (distanceKm > maxKm) {
    return {
      orderType,
      origin: RESTAURANT_ORIGIN_LABEL,
      destination: [address.street, address.city, address.pincode].filter(Boolean).join(', '),
      coords,
      distanceKm,
      estimatedMinutes: road.estimatedMinutes,
      distanceSource: road.source,
      slabLabel: `Beyond ${maxKm} KM`,
      minOrderRequired: 0,
      deliveryCharge: null,
      bulkDiscount: 0,
      isDeliverable: false,
      meetsMinOrder: false,
      message: `Road distance is ${distanceKm} KM. Home delivery is available up to ${maxKm} KM from Chilli Express, Daniyawan (Patna). Please choose Store Pickup.`,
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
    origin: RESTAURANT_ORIGIN_LABEL,
    destination: [address.street, address.city, address.pincode].filter(Boolean).join(', '),
    coords,
    distanceKm,
    estimatedMinutes: road.estimatedMinutes,
    distanceSource: road.source,
    slabLabel: matchedSlab?.label || `${distanceKm} KM`,
    minOrderRequired,
    baseDeliveryCharge: deliveryCharge,
    deliveryCharge,
    bulkDiscount,
    isDeliverable: true,
    meetsMinOrder,
    message: meetsMinOrder
      ? `Road distance: ${distanceKm} KM (${matchedSlab?.label}). Minimum order ₹${minOrderRequired} met. Delivery fee: ₹${deliveryCharge}.`
      : `Minimum order for ${distanceKm} KM (${matchedSlab?.label}) is ₹${minOrderRequired}. Add ₹${minOrderRequired - subtotal} more to proceed.`,
  };
};

const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const buildCaptchaSvg = (code) => {
  const chars = code.split('');
  const letters = chars
    .map((ch, idx) => {
      const x = 24 + idx * 30;
      const y = 36 + ((idx % 2 === 0 ? -1 : 1) * (2 + (idx % 3)));
      const rot = (idx % 2 === 0 ? -1 : 1) * (6 + idx * 2);
      const colors = ['#FACC15', '#FFFFFF', '#FDE68A', '#FCA5A5'];
      const fill = colors[idx % colors.length];
      return `<text x="${x}" y="${y}" fill="${fill}" font-family="monospace, sans-serif" font-size="26" font-weight="900" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="210" height="54" viewBox="0 0 210 54">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2D1B14"/>
        <stop offset="100%" stop-color="#7F1D1D"/>
      </linearGradient>
    </defs>
    <rect width="210" height="54" rx="10" fill="url(#bg)"/>
    <line x1="8" y1="16" x2="202" y2="40" stroke="#FACC15" stroke-opacity="0.28" stroke-width="1.5"/>
    <line x1="12" y1="42" x2="198" y2="14" stroke="#FFFFFF" stroke-opacity="0.2" stroke-width="1.5"/>
    <circle cx="38" cy="14" r="2" fill="#FACC15" fill-opacity="0.35"/>
    <circle cx="170" cy="40" r="2.5" fill="#FFFFFF" fill-opacity="0.3"/>
    ${letters}
  </svg>`;
};

// GET /api/orders/captcha - Generate checkout CAPTCHA challenge
router.get('/captcha', protect, async (req, res, next) => {
  try {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      code += CAPTCHA_CHARS[crypto.randomInt(0, CAPTCHA_CHARS.length)];
    }
    const challengeId = crypto.randomUUID();
    const answerHash = crypto.createHash('sha256').update(code).digest('hex');
    await CaptchaChallenge.create({
      challengeId,
      answerHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });
    const svg = buildCaptchaSvg(code);
    const svgDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    res.json({ captchaId: challengeId, svgDataUrl, expiresInSeconds: 300 });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/reverse-geocode - Convert GPS coordinates to editable address
router.post('/reverse-geocode', protect, async (req, res, next) => {
  try {
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ message: 'Valid latitude and longitude are required.' });
    }

    if (process.env.GOOGLE_MAPS_API_KEY) {
      const gData = await fetchJsonWithTimeout(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(process.env.GOOGLE_MAPS_API_KEY)}`
      );
      const first = gData?.results?.[0];
      if (first) {
        const comp = first.address_components || [];
        const getComp = (t) => comp.find((c) => c.types?.includes(t))?.long_name || '';
        const houseNo = getComp('street_number');
        const route = getComp('route');
        const sublocality = getComp('sublocality_level_1') || getComp('sublocality');
        return res.json({
          lat,
          lng,
          houseNumber: houseNo,
          street: [houseNo, route, sublocality].filter(Boolean).join(', ') || first.formatted_address || '',
          landmark: getComp('premise') || getComp('point_of_interest') || '',
          city: getComp('locality') || getComp('administrative_area_level_2') || '',
          state: getComp('administrative_area_level_1') || '',
          pincode: getComp('postal_code').replace(/\D/g, '').slice(0, 6),
          formattedAddress: first.formatted_address || '',
          source: 'google_maps',
        });
      }
    }

    const nom = await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${lat}&lon=${lng}`,
      { headers: { 'User-Agent': 'ChilliExpressRestaurant/1.0 (https://chilliexpress.in)' } },
      6000
    );
    if (nom && nom.address && !nom.error) {
      const addr = nom.address;
      const houseNo = addr.house_number || '';
      const roadParts = [
        houseNo,
        addr.road || addr.pedestrian || addr.residential,
        addr.neighbourhood || addr.suburb || addr.hamlet,
      ].filter(Boolean);
      const landmark = addr.amenity || addr.building || addr.shop || addr.public_building || '';
      const city =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.city_district ||
        addr.state_district ||
        addr.county ||
        '';
      const state = addr.state || '';
      const pincode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);

      return res.json({
        lat,
        lng,
        houseNumber: houseNo,
        street: roadParts.join(', ') || nom.display_name || '',
        landmark,
        city,
        state,
        pincode,
        formattedAddress: nom.display_name || '',
        source: 'nominatim',
      });
    }

    // Secondary free reverse-geocode fallback (BigDataCloud)
    const bdc = await fetchJsonWithTimeout(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
      {},
      6000
    );
    if (bdc && (bdc.locality || bdc.city || bdc.principalSubdivision)) {
      const streetParts = [bdc.locality, bdc.city].filter(Boolean);
      return res.json({
        lat,
        lng,
        houseNumber: '',
        street: streetParts.join(', '),
        landmark: '',
        city: bdc.city || bdc.locality || '',
        state: bdc.principalSubdivision || '',
        pincode: String(bdc.postcode || '').replace(/\D/g, '').slice(0, 6),
        formattedAddress: [bdc.locality, bdc.city, bdc.principalSubdivision, bdc.postcode].filter(Boolean).join(', '),
        source: 'bigdatacloud',
      });
    }

    return res.status(502).json({
      message: 'Unable to fetch readable address from GPS coordinates. Please enter your delivery address manually.',
    });
  } catch (err) {
    next(err);
  }
});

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

const buildUpiPaymentPayload = async ({ order, settings }) => {
  const upiId = settings?.upiPayment?.upiId || '';
  const merchantName = settings?.upiPayment?.merchantName || settings?.restaurantName || 'Chilli Express';
  const qrCodeUrl = String(settings?.upiPayment?.qrCodeUrl || '').trim();
  const amount = Number(order.totalAmount || 0).toFixed(2);
  const tr = order.upiPaymentRef || order.orderNumber;
  const tn = `Chilli Express Order ${order.orderNumber}`;
  const params = new URLSearchParams({
    pa: upiId,
    pn: merchantName,
    tr,
    tn,
    am: amount,
    cu: 'INR',
  }).toString();

  const upiUri = `upi://pay?${params}`;

  return {
    orderId: order._id,
    orderNumber: order.orderNumber,
    paymentRef: tr,
    upiId,
    merchantName,
    qrCodeUrl,
    isQrAvailable: Boolean(qrCodeUrl),
    exactAmount: Number(order.totalAmount),
    instructions:
      settings?.upiPayment?.instructions ||
      'Scan the official Chilli Express UPI QR code, complete the payment for the exact order amount, and optionally upload your payment screenshot.',
    upiUri,
    appLinks: {
      gpay: `tez://upi/pay?${params}`,
      phonepe: `phonepe://pay?${params}`,
      paytm: `paytmmp://pay?${params}`,
      bhim: `bhim://pay?${params}`,
      other: upiUri,
    },
  };
};

// POST /api/orders - Place COD, QR/UPI, or initiate Razorpay order (with CAPTCHA validation)
router.post('/', protect, upload.single('paymentScreenshot'), async (req, res, next) => {
  try {
    const parseJsonField = (val, fallback) => {
      if (typeof val === 'string') {
        try {
          return JSON.parse(val);
        } catch {
          return fallback;
        }
      }
      return val ?? fallback;
    };

    const items = parseJsonField(req.body.items, []);
    const deliveryAddress = parseJsonField(req.body.deliveryAddress, {});
    const {
      orderType = 'Delivery',
      tableNumber = '',
      couponCode = '',
      loyaltyPointsToRedeem = 0,
      paymentMethod = 'COD',
      specialInstructions = '',
      customerName,
      customerPhone,
      captchaId,
      captchaInput,
      utrNumber = '',
      existingOrderId = '',
    } = req.body;

    // If customer is returning/editing an existing unpaid order, check its status first
    let existingOrder = null;
    if (existingOrderId && /^[0-9a-fA-F]{24}$/.test(String(existingOrderId))) {
      existingOrder = await Order.findById(existingOrderId);
      if (existingOrder) {
        if (existingOrder.user?.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'Not authorized to modify this order.' });
        }
        if (existingOrder.paymentStatus === 'Paid') {
          const upiPayment = ['QR', 'UPI'].includes(existingOrder.paymentMethod)
            ? await buildUpiPaymentPayload({ order: existingOrder, settings })
            : null;
          return res.status(200).json({
            order: existingOrder,
            alreadyPaid: true,
            ...(upiPayment ? { upiPayment } : {}),
          });
        }
        if (existingOrder.status === 'Cancelled') {
          existingOrder = null;
        }
      }
    }

    // Validate CAPTCHA on backend
    if (!captchaId || !captchaInput || !String(captchaInput).trim()) {
      return res.status(400).json({ message: 'Please enter the CAPTCHA verification code.' });
    }
    const challenge = await CaptchaChallenge.findOne({ challengeId: String(captchaId).trim() });
    if (!challenge || challenge.used || new Date(challenge.expiresAt).getTime() < Date.now()) {
      return res.status(400).json({ message: 'CAPTCHA expired or invalid. Please refresh CAPTCHA and try again.' });
    }
    const incomingCaptchaHash = crypto
      .createHash('sha256')
      .update(String(captchaInput).trim().toUpperCase())
      .digest('hex');
    if (incomingCaptchaHash !== challenge.answerHash) {
      return res.status(400).json({ message: 'Incorrect CAPTCHA code. Please try again.' });
    }
    // Consume CAPTCHA (single-use)
    challenge.used = true;
    await challenge.save();

    if (!['COD', 'Razorpay', 'QR', 'UPI'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method selected.' });
    }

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
    let appliedCouponDoc = null;
    let couponDiscountApplied = 0;
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.trim().toUpperCase(), isActive: true });
      if (!coupon) {
        return res.status(400).json({ message: 'Invalid or inactive coupon code.' });
      }
      if (coupon.couponScope === 'personal' || coupon.assignedTo) {
        if (!coupon.assignedTo || coupon.assignedTo.toString() !== req.user._id.toString()) {
          return res.status(403).json({ message: 'This coupon is not valid for your account.' });
        }
      }
      const now = new Date();
      if (coupon.validFrom && new Date(coupon.validFrom) > now) {
        return res.status(400).json({ message: 'This coupon is not active yet.' });
      }
      if (new Date(coupon.validUntil) < now) {
        return res.status(400).json({ message: 'This coupon has expired.' });
      }
      if (coupon.usedCount >= coupon.usageLimit) {
        return res.status(400).json({ message: 'Coupon usage limit has been reached.' });
      }
      const perUser = coupon.perUserLimit || 1;
      const existingOrderAlreadyUsedThis =
        existingOrder && existingOrder.couponCode === coupon.code;
      if (!existingOrderAlreadyUsedThis) {
        const userUsedCount = Array.isArray(coupon.usedBy)
          ? coupon.usedBy.filter((u) => u.user && u.user.toString() === req.user._id.toString()).length
          : 0;
        if (userUsedCount >= perUser) {
          return res.status(400).json({
            message:
              perUser === 1
                ? 'You have already used this coupon.'
                : `You have reached the maximum ${perUser} uses for this coupon.`,
          });
        }
      }
      if (subtotal < coupon.minOrderAmount) {
        return res.status(400).json({ message: `Minimum order amount ₹${coupon.minOrderAmount} required for this coupon.` });
      }
      if (coupon.discountType === 'percentage') {
        couponDiscountApplied = Math.round(
          Math.min((subtotal * coupon.discountValue) / 100, coupon.maxDiscount || 500)
        );
      } else {
        couponDiscountApplied = Math.round(Math.min(coupon.discountValue, subtotal));
      }
      discountAmount += couponDiscountApplied;
      appliedCoupon = coupon.code;
      appliedCouponDoc = coupon;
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
    const isUpiFlow = paymentMethod === 'QR' || paymentMethod === 'UPI';

    let upiPaymentRef = '';
    let upiIdUsed = '';
    let screenshotUrl = '';
    if (isUpiFlow) {
      upiIdUsed = String(settings?.upiPayment?.upiId || '').trim();
      const adminQrUrl = String(settings?.upiPayment?.qrCodeUrl || '').trim();
      if (!adminQrUrl) {
        return res.status(400).json({
          message: 'UPI QR payment is currently unavailable because the restaurant has not uploaded a QR code yet.',
        });
      }
      if (!upiIdUsed) {
        return res.status(400).json({
          message: 'UPI / QR payment is currently unavailable because the restaurant UPI ID is not configured.',
        });
      }
      upiPaymentRef = `CE-PAY-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
      if (req.file) {
        screenshotUrl = await uploadImage(req.file.path, req.file.mimetype);
      }
    }

    const resolvedAddress = {
      ...deliveryAddress,
      ...(deliveryEval.coords ? { lat: deliveryEval.coords.lat, lng: deliveryEval.coords.lng } : {}),
    };

    const orderPayload = {
      orderNumber,
      user: req.user._id,
      customerName: customerName || req.user.name,
      customerPhone: cleanPhone,
      customerEmail: req.user.email,
      items: verifiedItems,
      orderType,
      tableNumber,
      deliveryAddress: resolvedAddress,
      subtotal,
      gstAmount,
      deliveryCharge,
      deliveryDistanceKm: deliveryEval.distanceKm || 0,
      deliveryCalculation: {
        origin: deliveryEval.origin || RESTAURANT_ORIGIN_LABEL,
        destination: deliveryEval.destination || '',
        distanceKm: deliveryEval.distanceKm || 0,
        estimatedMinutes: deliveryEval.estimatedMinutes || 25,
        distanceSource: deliveryEval.distanceSource || '',
        slabLabel: deliveryEval.slabLabel || '',
        minOrderRequired: deliveryEval.minOrderRequired || 0,
        deliveryCharge: deliveryEval.deliveryCharge || 0,
        isDeliverable: deliveryEval.isDeliverable,
        meetsMinOrder: deliveryEval.meetsMinOrder,
      },
      minOrderRequired: deliveryEval.minOrderRequired,
      bulkDiscountAmount: deliveryEval.bulkDiscount,
      discountAmount,
      couponCode: appliedCoupon,
      loyaltyPointsUsed: pointsUsed,
      loyaltyPointsEarned: Math.floor(totalAmount / 20),
      totalAmount,
      paymentMethod,
      paymentStatus: isOnline ? 'Paid' : isUpiFlow ? 'Pending Verification' : 'Pending',
      ...(isUpiFlow
        ? {
            upiPaymentRef,
            upiIdUsed,
            ...(screenshotUrl ? { paymentScreenshot: screenshotUrl, paymentSubmittedAt: new Date() } : {}),
            paymentVerification: {
              status: 'Pending Verification',
              history: [
                {
                  action: screenshotUrl ? 'Submitted' : 'Initiated',
                  by: req.user._id,
                  byName: req.user.name,
                  reason: screenshotUrl
                    ? 'Customer submitted UPI/QR payment screenshot for verification'
                    : `UPI payment request initiated (${upiPaymentRef})`,
                },
              ],
            },
          }
        : {}),
      status: 'Order Placed',
      specialInstructions,
      statusHistory: [
        {
          status: 'Order Placed',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          note: isOnline
            ? 'Razorpay payment verified & order placed'
            : isUpiFlow
            ? `${paymentMethod} payment initiated (Pending Verification)`
            : 'Cash on Delivery order placed',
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

    // Cash on Delivery or UPI/QR (Pending Verification): update existing unpaid order or create new Order
    let order;
    if (existingOrder) {
      const prevCoupon = existingOrder.couponCode || '';
      const keptRef = existingOrder.upiPaymentRef || upiPaymentRef;
      Object.assign(existingOrder, {
        ...orderPayload,
        orderNumber: existingOrder.orderNumber,
        upiPaymentRef: isUpiFlow ? keptRef : '',
      });
      order = await existingOrder.save();

      await Payment.findOneAndUpdate(
        { order: order._id },
        {
          amount: totalAmount,
          method: paymentMethod,
          status: isUpiFlow ? 'Pending Verification' : 'Created',
          ...(isUpiFlow ? { upiPaymentRef: keptRef, upiIdUsed } : {}),
        },
        { upsert: true }
      );

      if (appliedCouponDoc && prevCoupon !== appliedCoupon) {
        await Coupon.findByIdAndUpdate(appliedCouponDoc._id, {
          $inc: { usedCount: 1 },
          $push: {
            usedBy: {
              user: req.user._id,
              orderId: order._id,
              orderNumber: order.orderNumber,
              discountApplied: couponDiscountApplied,
              usedAt: new Date(),
            },
          },
        });
      }

      const upiPayment = isUpiFlow ? await buildUpiPaymentPayload({ order, settings }) : null;
      return res.status(200).json({ order, updatedExisting: true, ...(upiPayment ? { upiPayment } : {}) });
    }

    order = await Order.create(orderPayload);

    await Payment.create({
      user: req.user._id,
      order: order._id,
      paymentFor: 'Order',
      amount: totalAmount,
      method: paymentMethod,
      status: isUpiFlow ? 'Pending Verification' : 'Created',
      ...(isUpiFlow
        ? {
            upiPaymentRef,
            screenshotUrl,
            upiIdUsed,
            ...(screenshotUrl ? { submittedAt: new Date() } : {}),
            verificationHistory: [
              {
                action: screenshotUrl ? 'Submitted' : 'Initiated',
                adminName: req.user.name,
                note: screenshotUrl
                  ? 'Customer submitted UPI payment screenshot'
                  : `UPI payment initiated (${upiPaymentRef})`,
              },
            ],
          }
        : {}),
    });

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

    if (appliedCouponDoc) {
      await Coupon.findByIdAndUpdate(appliedCouponDoc._id, {
        $inc: { usedCount: 1 },
        $push: {
          usedBy: {
            user: req.user._id,
            orderId: order._id,
            orderNumber: order.orderNumber,
            discountApplied: couponDiscountApplied,
            usedAt: new Date(),
          },
        },
      });
    }

    await Notification.create({
      targetRole: 'admin',
      title: isUpiFlow ? `New ${paymentMethod} Order: ${order.orderNumber}` : `New COD Order ${order.orderNumber}`,
      message: isUpiFlow
        ? `${order.customerName} placed a ₹${order.totalAmount} ${paymentMethod} order (${upiPaymentRef}). Pending Verification.`
        : `${order.customerName} placed a ₹${order.totalAmount} COD order.`,
      type: isUpiFlow ? 'payment' : 'order',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('order:new', order);
      if (isUpiFlow) io.to('role:admin').emit('payment:new', order);
    }

    const upiPayment = isUpiFlow ? await buildUpiPaymentPayload({ order, settings }) : null;
    res.status(201).json({ order, ...(upiPayment ? { upiPayment } : {}) });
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
    const orders = await Order.find(filter)
      .populate('user', 'customerId name email phone')
      .sort({ createdAt: -1 });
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

const trySendDeliveryReceipt = async (order) => {
  if (!order.customerEmail) {
    order.receiptEmail = {
      status: 'Failed',
      error: 'Customer email address is missing on order',
      attempts: (order.receiptEmail?.attempts || 0) + 1,
    };
    await order.save();
    return;
  }
  if (order.receiptEmail?.status === 'Sent') {
    return;
  }
  const attempts = (order.receiptEmail?.attempts || 0) + 1;
  try {
    const pdfBuffer = await generateOrderInvoiceBuffer(order);
    await sendDeliveryReceiptEmail({ order, pdfBuffer });
    order.receiptEmail = {
      status: 'Sent',
      sentAt: new Date(),
      error: '',
      attempts,
    };
  } catch (mailErr) {
    console.error(`Delivery receipt email failed for ${order.orderNumber}:`, mailErr.message);
    order.receiptEmail = {
      status: 'Failed',
      error: mailErr.message,
      attempts,
    };
  }
  await order.save();
};

// GET /api/orders/:id/upi-details - Get dynamic UPI intent links & QR for an order
router.get('/:id/upi-details', protect, async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.user?.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    const settings = (await RestaurantSettings.findOne()) || {};
    const upiPayment = await buildUpiPaymentPayload({ order, settings });
    res.json({ order, upiPayment });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:id/upload-payment-proof - Upload payment screenshot for UPI / QR order
router.post('/:id/upload-payment-proof', protect, upload.single('paymentScreenshot'), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.user?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this order' });
    }
    if (!['QR', 'UPI'].includes(order.paymentMethod)) {
      return res.status(400).json({ message: 'Payment proof upload is only for UPI/QR orders' });
    }
    if (order.paymentStatus === 'Paid') {
      return res.status(400).json({ message: 'Payment is already verified and marked as Paid' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload your payment screenshot.' });
    }

    const screenshotUrl = await uploadImage(req.file.path, req.file.mimetype);
    if (req.body.upiAppSelected) {
      order.upiAppSelected = String(req.body.upiAppSelected).trim();
    }
    order.paymentScreenshot = screenshotUrl;
    order.paymentSubmittedAt = new Date();
    order.paymentStatus = 'Pending Verification';
    order.paymentVerification = order.paymentVerification || { history: [] };
    order.paymentVerification.status = 'Pending Verification';
    order.paymentVerification.rejectionReason = '';
    order.paymentVerification.history.push({
      action: 'Screenshot Uploaded',
      by: req.user._id,
      byName: req.user.name,
      reason: order.upiAppSelected
        ? `Customer uploaded payment screenshot (${order.upiAppSelected})`
        : 'Customer uploaded payment screenshot',
    });
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        screenshotUrl,
        submittedAt: new Date(),
        status: 'Pending Verification',
        rejectionReason: '',
        $push: {
          verificationHistory: {
            action: 'Screenshot Uploaded',
            adminName: req.user.name,
            note: 'Customer uploaded payment screenshot',
          },
        },
      }
    );

    await Notification.create({
      targetRole: 'admin',
      title: `Payment Screenshot Received: ${order.orderNumber}`,
      message: `${order.customerName} uploaded payment proof for ₹${order.totalAmount}.`,
      type: 'payment',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('payment:new', order);
      io.to('role:admin').emit('order:updated', order);
    }

    res.json({ message: 'Payment screenshot uploaded. Status: Pending Verification.', order });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/:id/resubmit-qr - Customer resubmits payment screenshot after rejection
router.post('/:id/resubmit-qr', protect, upload.single('paymentScreenshot'), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.user?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this order' });
    }
    if (!['QR', 'UPI'].includes(order.paymentMethod)) {
      return res.status(400).json({ message: 'This order does not use UPI/QR payment' });
    }
    if (order.paymentStatus === 'Paid') {
      return res.status(400).json({ message: 'Payment is already verified and marked as Paid' });
    }
    if (order.paymentStatus !== 'Rejected') {
      return res.status(400).json({ message: 'Payment can only be resubmitted if it was rejected' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Please upload the new payment screenshot.' });
    }

    const screenshotUrl = await uploadImage(req.file.path, req.file.mimetype);

    order.paymentScreenshot = screenshotUrl;
    order.paymentSubmittedAt = new Date();
    order.paymentStatus = 'Pending Verification';
    order.paymentVerification = order.paymentVerification || { history: [] };
    order.paymentVerification.status = 'Pending Verification';
    order.paymentVerification.rejectionReason = '';
    order.paymentVerification.history.push({
      action: 'Resubmitted',
      by: req.user._id,
      byName: req.user.name,
      reason: 'Customer uploaded a new payment screenshot',
    });
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        screenshotUrl,
        submittedAt: new Date(),
        status: 'Pending Verification',
        rejectionReason: '',
        $push: {
          verificationHistory: {
            action: 'Resubmitted',
            adminName: req.user.name,
            note: 'Customer uploaded a new payment screenshot',
          },
        },
      }
    );

    await Notification.create({
      targetRole: 'admin',
      title: `QR Payment Resubmitted: ${order.orderNumber}`,
      message: `${order.customerName} uploaded a new payment screenshot for ₹${order.totalAmount}.`,
      type: 'payment',
      link: '/admin',
    });

    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').emit('payment:new', order);
      io.to('role:admin').emit('order:updated', order);
    }

    res.json({ message: 'Payment details resubmitted for verification', order });
  } catch (err) {
    next(err);
  }
});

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
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      note: rejectionReason || note || `Updated by ${req.user.name}`,
    });
    await order.save();

    if (status === 'Delivered') {
      await trySendDeliveryReceipt(order);
    }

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

// ADMIN ONLY: Safe retry for delivery receipt email
router.post('/:id/retry-receipt', protect, authorize('admin'), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'Delivered' && order.status !== 'Completed') {
      return res.status(400).json({ message: 'Delivery receipt can only be sent for Delivered orders.' });
    }
    if (order.receiptEmail?.status === 'Sent') {
      return res.status(409).json({ message: 'Delivery receipt email has already been sent for this order.' });
    }
    await trySendDeliveryReceipt(order);
    if (order.receiptEmail?.status !== 'Sent') {
      return res.status(500).json({
        message: order.receiptEmail?.error || 'Failed to send delivery receipt email.',
        order,
      });
    }
    res.json({ message: 'Delivery receipt email sent successfully.', order });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
