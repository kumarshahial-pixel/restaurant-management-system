const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    reservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation' },
    paymentFor: {
      type: String,
      enum: ['Order', 'Reservation'],
      required: true,
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    method: { type: String, enum: ['Razorpay', 'COD', 'QR', 'UPI'], required: true },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, sparse: true },
    razorpaySignature: { type: String },
    upiPaymentRef: { type: String, default: '' },
    utrNumber: { type: String, default: '', trim: true, index: true },
    screenshotUrl: { type: String, default: '' },
    upiIdUsed: { type: String, default: '' },
    submittedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedByName: { type: String, default: '' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, default: '' },
    verificationNotes: { type: String, default: '' },
    verificationHistory: [
      {
        action: String,
        adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adminName: String,
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
    status: {
      type: String,
      enum: ['Created', 'Pending Verification', 'Verified', 'Rejected', 'Failed', 'Refunded'],
      default: 'Created',
    },
    refundStatus: {
      type: String,
      enum: ['None', 'Requested', 'Processing', 'Completed', 'Rejected'],
      default: 'None',
    },
    refundMethod: {
      type: String,
      enum: ['None', 'Razorpay', 'Manual UPI', 'Cash'],
      default: 'None',
    },
    refundReason: { type: String, default: '' },
    refundRequestedAt: { type: Date },
    refundProcessedAt: { type: Date },
    refundProcessedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    refundProcessedByName: { type: String, default: '' },
    refundId: { type: String, default: '' },
    refundAmount: { type: Number, default: 0 },
    failureReason: { type: String, default: '' },
    pendingOrderPayload: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
