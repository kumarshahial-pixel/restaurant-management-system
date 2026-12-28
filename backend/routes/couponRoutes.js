const express = require('express');
const Coupon = require('../models/Coupon');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// PUBLIC/CUSTOMER: Validate coupon
router.post('/validate', protect, async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const coupon = await Coupon.findOne({ code: (code || '').trim().toUpperCase(), isActive: true });
    if (!coupon) return res.status(404).json({ message: 'Invalid or inactive coupon code' });
    if (new Date(coupon.validUntil) < new Date()) return res.status(400).json({ message: 'Coupon has expired' });
    if (coupon.usedCount >= coupon.usageLimit) return res.status(400).json({ message: 'Coupon usage limit reached' });
    if (Number(subtotal) < coupon.minOrderAmount) {
      return res.status(400).json({ message: `Minimum order amount ₹${coupon.minOrderAmount} required` });
    }
    let discount =
      coupon.discountType === 'percentage'
        ? Math.min((Number(subtotal) * coupon.discountValue) / 100, coupon.maxDiscount || 500)
        : Math.min(coupon.discountValue, Number(subtotal));

    res.json({ coupon, discount: Math.round(discount) });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Get all coupons
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json(coupons);
  } catch (err) {
    next(err);
  }
});

router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const coupon = await Coupon.create(req.body);
    res.status(201).json(coupon);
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
