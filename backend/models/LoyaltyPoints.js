const mongoose = require('mongoose');

const loyaltyPointsSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    points: { type: Number, required: true },
    type: {
      type: String,
      enum: ['Earned', 'Redeemed', 'Bonus', 'Referral'],
      required: true,
    },
    description: { type: String, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  },
  { timestamps: true }
);

loyaltyPointsSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('LoyaltyPoints', loyaltyPointsSchema);
