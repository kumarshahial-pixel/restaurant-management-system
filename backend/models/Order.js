const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food', required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true },
    portion: { type: String, default: 'Regular' },
    variantName: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    customizations: [{ name: String, option: String, extraPrice: Number }],
    specialInstructions: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    customerEmail: { type: String, default: '' },
    items: [orderItemSchema],
    orderType: {
      type: String,
      enum: ['Delivery', 'Dine-In', 'Takeaway', 'Pickup', 'Table-QR'],
      default: 'Delivery',
    },
    tableNumber: { type: String, default: '' },
    deliveryAddress: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
      lat: { type: Number },
      lng: { type: Number },
    },
    deliveryCalculation: {
      origin: { type: String, default: 'Chilli Express, New Bypass Road, NH-30A, Daniyawan, Patna, Bihar, India' },
      destination: { type: String, default: '' },
      distanceKm: { type: Number, default: 0 },
      estimatedMinutes: { type: Number, default: 0 },
      distanceSource: { type: String, default: '' },
      slabLabel: { type: String, default: '' },
      minOrderRequired: { type: Number, default: 0 },
      deliveryCharge: { type: Number, default: 0 },
      isDeliverable: { type: Boolean, default: true },
      meetsMinOrder: { type: Boolean, default: true },
    },
    subtotal: { type: Number, required: true },
    gstAmount: { type: Number, required: true, default: 0 },
    deliveryCharge: { type: Number, required: true, default: 0 },
    deliveryDistanceKm: { type: Number, default: 0 },
    minOrderRequired: { type: Number, default: 0 },
    bulkDiscountAmount: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    couponId: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon', default: null },
    couponStatus: {
      type: String,
      enum: ['None', 'Reserved', 'Redeemed', 'Released'],
      default: 'None',
    },
    couponDiscountAmount: { type: Number, default: 0 },
    loyaltyPointsUsed: { type: Number, default: 0 },
    loyaltyPointsEarned: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['Razorpay', 'COD', 'QR', 'UPI'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Pending Verification', 'Paid', 'Rejected', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
    upiPaymentRef: { type: String, default: '' },
    upiIdUsed: { type: String, default: '' },
    upiAppSelected: { type: String, default: '' },
    utrNumber: { type: String, default: '', trim: true },
    paymentScreenshot: { type: String, default: '' },
    paymentSubmittedAt: { type: Date },
    paymentVerification: {
      status: {
        type: String,
        enum: ['Not Applicable', 'Pending Verification', 'Verified', 'Rejected'],
        default: 'Not Applicable',
      },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      verifiedByName: { type: String, default: '' },
      verifiedAt: { type: Date },
      rejectionReason: { type: String, default: '' },
      history: [
        {
          action: { type: String, required: true },
          by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          byName: { type: String, default: '' },
          reason: { type: String, default: '' },
          at: { type: Date, default: Date.now },
        },
      ],
    },
    receiptEmail: {
      status: {
        type: String,
        enum: ['Not Sent', 'Sent', 'Failed'],
        default: 'Not Sent',
      },
      sentAt: { type: Date },
      error: { type: String, default: '' },
      attempts: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: [
        'Draft',
        'Order Placed',
        'Confirmed',
        'Preparing',
        'Ready for Pickup',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
        'Pending',
        'Placed',
        'Ready',
        'Served',
        'Completed',
      ],
      default: 'Order Placed',
    },
    isDraft: { type: Boolean, default: false, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    confirmedAt: { type: Date, default: null },
    adminNotified: { type: Boolean, default: false },
    codCollectedAt: { type: Date, default: null },
    codCollectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    codCollectedByName: { type: String, default: '' },
    cancellationReason: { type: String, default: '' },
    specialInstructions: { type: String, default: '' },
    estimatedPrepMinutes: { type: Number, default: 25 },
    assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    statusHistory: [
      {
        status: String,
        updatedAt: { type: Date, default: Date.now },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        updatedByName: { type: String, default: '' },
        note: String,
      },
    ],
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ razorpayOrderId: 1 });
orderSchema.index({ utrNumber: 1 });

module.exports = mongoose.model('Order', orderSchema);
