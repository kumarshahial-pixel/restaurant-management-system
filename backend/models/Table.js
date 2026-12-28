const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema(
  {
    tableNumber: { type: String, required: true, unique: true, trim: true },
    capacity: { type: Number, required: true, min: 1, max: 30 },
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
    seatingSubType: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    occupancyStatus: {
      type: String,
      enum: ['Available', 'Occupied', 'Reserved', 'Cleaning'],
      default: 'Available',
    },
    cleaningStatus: {
      type: String,
      enum: ['Clean', 'Needs Cleaning', 'Cleaning In Progress'],
      default: 'Clean',
    },
    isBlocked: { type: Boolean, default: false },
    blockReason: { type: String, default: '' },
    floorNote: { type: String, default: '' },
  },
  { timestamps: true }
);

tableSchema.index({ diningArea: 1, isBlocked: 1 });

module.exports = mongoose.model('Table', tableSchema);
