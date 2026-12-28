const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food', required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true },
    portion: { type: String, enum: ['Regular', 'Half', 'Full'], default: 'Regular' },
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
      enum: ['Delivery', 'Dine-In', 'Takeaway', 'Table-QR'],
      default: 'Delivery',
    },
    tableNumber: { type: String, default: '' },
    deliveryAddress: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    subtotal: { type: Number, required: true },
    gstAmount: { type: Number, required: true, default: 0 },
    deliveryCharge: { type: Number, required: true, default: 0 },
    deliveryDistanceKm: { type: Number, default: 0 },
    minOrderRequired: { type: Number, default: 0 },
    bulkDiscountAmount: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    couponCode: { type: String, default: '' },
    loyaltyPointsUsed: { type: Number, default: 0 },
    loyaltyPointsEarned: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['Razorpay', 'COD'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
    status: {
      type: String,
      enum: [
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
    cancellationReason: { type: String, default: '' },
    specialInstructions: { type: String, default: '' },
    estimatedPrepMinutes: { type: Number, default: 25 },
    assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    statusHistory: [
      {
        status: String,
        updatedAt: { type: Date, default: Date.now },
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

module.exports = mongoose.model('Order', orderSchema);
