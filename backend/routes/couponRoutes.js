const express = require('express');
const crypto = require('crypto');
const Coupon = require('../models/Coupon');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getUserUsageCount,
  getUserReservedCount,
  getActiveReservedCount,
  validateCouponForUser,
} = require('../utils/couponHelper');

const router = express.Router();

const computeCouponStatus = (c) => {
  const now = new Date();
  if (!c.isActive) return 'Deactivated';
  if ((c.usedCount || 0) >= (c.usageLimit || 1)) return 'Used';
  if ((c.usedCount || 0) + getActiveReservedCount(c) >= (c.usageLimit || 1)) return 'Reserved';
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

// CUSTOMER: Get all currently active Common (public) coupons eligible for this customer
router.get('/public', protect, async (req, res, next) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      couponScope: { $ne: 'personal' },
      isActive: true,
      validUntil: { $gte: now },
      $or: [{ validFrom: { $lte: now } }, { validFrom: null }, { validFrom: { $exists: false } }],
    })
      .select('code description discountType discountValue minOrderAmount maxDiscount validFrom validUntil usageLimit usedCount perUserLimit allowStacking usedBy reservedBy')
      .sort({ discountValue: -1, createdAt: -1 })
      .lean();

    const available = coupons
      .filter((c) => {
        if ((c.usedCount || 0) + getActiveReservedCount(c) >= (c.usageLimit || 100)) return false;
        const userUsed = getUserUsageCount(c, req.user._id);
        const userReserved = getUserReservedCount(c, req.user._id);
        const perUser = c.perUserLimit || 1;
        return userUsed + userReserved < perUser;
      })
      .map(({ usedBy, reservedBy, ...rest }) => ({
        ...rest,
        userUsedCount: getUserUsageCount({ usedBy }, req.user._id),
        userReservedCount: getUserReservedCount({ reservedBy }, req.user._id),
      }));

    res.json(available);
  } catch (err) {
    next(err);
  }
});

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

    const enriched = coupons.map((c) => {
      const userUsedCount = getUserUsageCount(c, req.user._id);
      const userReservedCount = getUserReservedCount(c, req.user._id);
      return {
        ...c,
        userUsedCount,
        userReservedCount,
        computedStatus: userReservedCount > 0 && userUsedCount + userReservedCount >= (c.perUserLimit || 1)
          ? 'Reserved'
          : computeCouponStatus(c),
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: Validate common or personal coupon (strict ownership, reservation & per-user limit checks)
router.post('/validate', protect, async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const result = await validateCouponForUser({
      code,
      userId: req.user._id,
      subtotal,
    });
    if (!result.ok) {
      return res.status(result.status).json({ message: result.message });
    }
    const { coupon, discount } = result;
    const perUser = coupon.perUserLimit || 1;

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
        couponScope: coupon.couponScope || 'public',
        perUserLimit: perUser,
        allowStacking: Boolean(coupon.allowStacking),
      },
      discount,
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Get all coupons (supports ?scope=personal|public)
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.scope === 'personal') {
      filter.couponScope = 'personal';
    } else if (req.query.scope === 'public') {
      filter.couponScope = { $ne: 'personal' };
    }
    if (req.query.customerId) {
      filter.assignedTo = req.query.customerId;
    }
    const coupons = await Coupon.find(filter)
      .populate('assignedTo', 'name email phone customerId')
      .populate('createdBy', 'name')
      .populate('reservedBy.user', 'name email customerId')
      .populate('usedBy.user', 'name email customerId')
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      coupons.map((c) => ({
        ...c,
        couponScope: c.couponScope || 'public',
        reservedCount: getActiveReservedCount(c),
        computedStatus: computeCouponStatus(c),
      }))
    );
  } catch (err) {
    next(err);
  }
});

// ADMIN: Create common (public) or personalized customer coupon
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
        perUserLimit: Number(payload.perUserLimit ?? payload.usageLimit ?? 1),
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

    // Common (public) coupon creation
    const cleanCode = String(payload.code || '').trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ message: 'Coupon code is required.' });
    }
    if (await Coupon.exists({ code: cleanCode })) {
      return res.status(409).json({ message: `Coupon code "${cleanCode}" already exists.` });
    }

    const coupon = await Coupon.create({
      code: cleanCode,
      description: payload.description || '',
      discountType: payload.discountType || 'percentage',
      discountValue: Number(payload.discountValue),
      minOrderAmount: Number(payload.minOrderAmount ?? 0),
      maxDiscount: Number(payload.maxDiscount ?? 500),
      validFrom: payload.validFrom ? new Date(payload.validFrom) : new Date(),
      validUntil: new Date(payload.validUntil),
      usageLimit: Number(payload.usageLimit ?? 100),
      perUserLimit: Number(payload.perUserLimit ?? 1),
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
      allowStacking: Boolean(payload.allowStacking),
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

// ADMIN: Update / edit / toggle active status of common or personal coupon
router.patch('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const allowed = [
      'code',
      'discountType',
      'discountValue',
      'isActive',
      'validFrom',
      'validUntil',
      'usageLimit',
      'perUserLimit',
      'minOrderAmount',
      'maxDiscount',
      'adminNote',
      'description',
      'allowStacking',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = key === 'code' ? String(req.body[key]).trim().toUpperCase() : req.body[key];
      }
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
