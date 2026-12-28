const mongoose = require('mongoose');

const membershipSchema = new mongoose.Schema(
  {
    tier: {
      type: String,
      enum: ['Silver', 'Gold', 'Platinum'],
      required: true,
      unique: true,
    },
    minPoints: { type: Number, required: true },
    discountPercent: { type: Number, required: true },
    freeDelivery: { type: Boolean, default: false },
    priorityBooking: { type: Boolean, default: false },
    pointsMultiplier: { type: Number, default: 1 },
    perks: [{ type: String }],
    badgeColor: { type: String, default: '#71717a' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Membership', membershipSchema);
