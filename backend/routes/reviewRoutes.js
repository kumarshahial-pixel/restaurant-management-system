const express = require('express');
const Review = require('../models/Review');
const Food = require('../models/Food');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// PROTECTED: Get reviews (optionally filtered by foodId)
router.get('/', protect, async (req, res, next) => {
  try {
    const filter = { isApproved: true };
    if (req.query.foodId) filter.food = req.query.foodId;
    const reviews = await Review.find(filter)
      .populate('user', 'name membershipTier')
      .populate('food', 'name image')
      .sort({ createdAt: -1 });
    res.json(reviews);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: Create review
router.post('/', protect, async (req, res, next) => {
  try {
    const { foodId, orderId, rating, comment, reviewType } = req.body;
    const review = await Review.create({
      user: req.user._id,
      food: foodId || undefined,
      order: orderId || undefined,
      rating: Number(rating),
      comment,
      reviewType: reviewType || (foodId ? 'Food' : 'Restaurant'),
    });

    if (foodId) {
      const stats = await Review.aggregate([
        { $match: { food: review.food, isApproved: true } },
        { $group: { _id: '$food', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]);
      if (stats.length > 0) {
        await Food.findByIdAndUpdate(foodId, {
          rating: Number(stats[0].avg.toFixed(1)),
          numReviews: stats[0].count,
        });
      }
    }

    const populated = await review.populate('user', 'name membershipTier');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Reply to review
router.patch('/:id/reply', protect, authorize('admin'), async (req, res, next) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { managerReply: req.body.managerReply },
      { new: true }
    ).populate('user', 'name');
    res.json(review);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
