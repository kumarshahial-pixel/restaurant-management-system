const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    bookingId: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
    guestName: { type: String, required: true },
    guestEmail: { type: String, required: true },
    guestPhone: { type: String, required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', required: true },
    diningArea: {
      type: String,
      enum: [
        'Indoor Dining',
        'Outdoor Dining',
        'Private Cabin',
        'Rooftop Dining',
        'VIP Dining',
        'Premium Dining',
        'Private Dining Room',
      ],
      required: true,
    },
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm (24h)
    endTime: { type: String, required: true }, // HH:mm (24h)
    startMinutes: { type: Number, required: true }, // minutes from 00:00
    endMinutes: { type: Number, required: true }, // minutes from 00:00
    durationMinutes: { type: Number, required: true },
    guests: { type: Number, required: true, min: 1 },
    occasion: {
      type: String,
      enum: ['Regular Dining', 'Birthday', 'Anniversary', 'Business Dinner', 'Date Night', 'Family Celebration'],
      default: 'Regular Dining',
    },
    specialPackage: { type: String, default: 'None' },
    preOrderedItems: [
      {
        food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food' },
        name: String,
        quantity: Number,
        price: Number,
      },
    ],
    advanceAmount: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['Not Required', 'Pending', 'Paid', 'Refunded'],
      default: 'Not Required',
    },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'],
      default: 'Confirmed',
    },
    qrCodeDataUrl: { type: String, default: '' },
    specialRequests: { type: String, default: '' },
    cancelledAt: { type: Date },
    cancelReason: { type: String, default: '' },
  },
  { timestamps: true }
);

reservationSchema.index({ table: 1, date: 1, status: 1 });
reservationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Reservation', reservationSchema);
