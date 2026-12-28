const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food' },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
    reviewType: { type: String, enum: ['Food', 'Restaurant'], default: 'Food' },
    isApproved: { type: Boolean, default: true },
    managerReply: { type: String, default: '' },
  },
  { timestamps: true }
);

reviewSchema.index({ food: 1, createdAt: -1 });

module.exports = mongoose.model('Review', reviewSchema);
