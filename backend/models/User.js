const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    password: { type: String, required: true, minlength: 6, select: false },
    role: {
      type: String,
      enum: ['customer', 'admin', 'staff', 'kitchen'],
      default: 'customer',
    },
    customerId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    avatar: { type: String, default: '' },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Food' }],
    loyaltyPoints: { type: Number, default: 100 },
    membershipTier: {
      type: String,
      enum: ['Silver', 'Gold', 'Platinum'],
      default: 'Silver',
    },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: String, default: '' },
    language: { type: String, enum: ['en', 'hi'], default: 'en' },
    isActive: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false, index: true },
    blockedAt: { type: Date, default: null },
    blockReason: { type: String, default: '' },
    blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    blockedByName: { type: String, default: '' },
    blockHistory: [
      {
        action: { type: String, enum: ['Blocked', 'Unblocked'], required: true },
        reason: { type: String, default: '' },
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        byName: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
    isPrimaryOwner: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    resetOtpHash: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false },
    resetOtpAttempts: { type: Number, default: 0, select: false },
    resetOtpLastSentAt: { type: Date, select: false },
    resetOtpRequestCount: { type: Number, default: 0, select: false },
    resetOtpWindowStart: { type: Date, select: false },
    resetAuthTokenHash: { type: String, select: false },
    resetAuthTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.referralCode) {
    const prefix = (this.name || 'CHILLI').replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'CHIL';
    this.referralCode = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
  }
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Strict one-phone-per-account unique index (ignores empty strings)
userSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string', $gt: '' } },
  }
);

module.exports = mongoose.model('User', userSchema);
