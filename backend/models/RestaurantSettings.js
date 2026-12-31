const mongoose = require('mongoose');

const restaurantSettingsSchema = new mongoose.Schema(
  {
    restaurantName: { type: String, default: 'Chilli Express' },
    managerName: { type: String, default: 'Anish Kumar' },
    tagline: { type: String, default: 'Fire-Kissed Flavors, Crafted With Passion' },
    contactPhone: { type: String, default: '9128666600' },
    contactEmail: { type: String, default: 'chilliexpress.patna@gmail.com' },
    address: {
      type: String,
      default: 'New Bypass Road, NH-30A, Daniyawan (Patna)',
    },
    restaurantLat: { type: Number, default: 25.4385 },
    restaurantLng: { type: Number, default: 85.2916 },
    googleMapsUrl: {
      type: String,
      default: 'https://www.google.com/maps/search/?api=1&query=Daniyawan+Patna+Bihar+India',
    },
    openingTime: { type: String, default: '11:00' }, // 24h HH:mm
    closingTime: { type: String, default: '21:00' }, // 24h HH:mm
    deliveryTimeLabel: { type: String, default: '11 AM to 9 PM' },
    minBookingDuration: { type: Number, default: 30 },
    maxBookingDuration: { type: Number, default: 240 },
    advanceBookingCharge: { type: Number, default: 0 },
    gstPercent: { type: Number, default: 0 },
    deliveryCharge: { type: Number, default: 40 },
    freeDeliveryThreshold: { type: Number, default: 1000 },
    maxDeliveryKm: { type: Number, default: 15 },
    bulkDiscountThreshold: { type: Number, default: 1500 },
    bulkDiscountPercent: { type: Number, default: 10 },
    deliverySlabs: {
      type: [
        {
          minKm: { type: Number, required: true },
          maxKm: { type: Number, required: true },
          minOrderAmount: { type: Number, required: true },
          label: { type: String, required: true },
        },
      ],
      default: [
        { minKm: 0, maxKm: 2, minOrderAmount: 199, label: '00–02 KM' },
        { minKm: 2, maxKm: 4, minOrderAmount: 299, label: '02–04 KM' },
        { minKm: 4, maxKm: 6, minOrderAmount: 399, label: '04–06 KM' },
        { minKm: 6, maxKm: 10, minOrderAmount: 499, label: '06–10 KM' },
        { minKm: 10, maxKm: 15, minOrderAmount: 599, label: '10–15 KM' },
      ],
    },
    isAcceptingOrders: { type: Boolean, default: true },
    isAcceptingReservations: { type: Boolean, default: true },
    announcement: {
      text: { type: String, default: 'Flat 10% OFF on Home Delivery orders of ₹1500 or above! Delivery: 11 AM – 9 PM.' },
      isActive: { type: Boolean, default: true },
    },
    socialLinks: {
      instagram: { type: String, default: 'https://instagram.com' },
      facebook: { type: String, default: 'https://facebook.com' },
      twitter: { type: String, default: 'https://x.com' },
    },
    upiPayment: {
      qrCodeUrl: { type: String, default: '' },
      upiId: { type: String, default: '' },
      merchantName: { type: String, default: 'Chilli Express' },
      instructions: {
        type: String,
        default:
          'Scan the UPI QR code using PhonePe, Google Pay, Paytm, or BHIM, complete the payment, and upload your payment screenshot below.',
      },
      isEnabled: { type: Boolean, default: true },
      updatedAt: { type: Date },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      updatedByName: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
