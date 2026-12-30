const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    discountType: { type: String, enum: ['percentage', 'flat'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    minOrderAmount: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 500 },
    validFrom: { type: Date, default: Date.now },
    validUntil: { type: Date, required: true },
    usageLimit: { type: Number, default: 100 },
    perUserLimit: { type: Number, default: 1, min: 1 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    couponScope: {
      type: String,
      enum: ['public', 'personal'],
      default: 'public',
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    assignedCustomerId: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    adminNote: {
      type: String,
      default: '',
      trim: true,
    },
    allowStacking: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    usedBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        orderNumber: { type: String, default: '' },
        discountApplied: { type: Number, default: 0 },
        usedAt: { type: Date, default: Date.now },
      },
    ],
    reservedBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        orderNumber: { type: String, default: '' },
        discountApplied: { type: Number, default: 0 },
        validUntilAtPlacement: { type: Date },
        reservedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

couponSchema.index({ couponScope: 1, assignedTo: 1, isActive: 1 });

module.exports = mongoose.model('Coupon', couponSchema);
