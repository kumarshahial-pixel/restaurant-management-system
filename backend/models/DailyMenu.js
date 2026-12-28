const mongoose = require('mongoose');

const mealItemSchema = new mongoose.Schema(
  {
    food: { type: mongoose.Schema.Types.ObjectId, ref: 'Food', required: true },
    mealType: {
      type: String,
      enum: ['All Day', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'],
      default: 'All Day',
    },
    specialPrice: { type: Number },
    isAvailable: { type: Boolean, default: true },
    isChefSpecial: { type: Boolean, default: false },
  },
  { _id: false }
);

const dailyMenuSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    description: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'published', 'archived'],
      default: 'draft',
    },
    isSpecialFestival: { type: Boolean, default: false },
    festivalName: { type: String, default: '' },
    items: [mealItemSchema],
    autoActivate: { type: Boolean, default: false },
    autoActivateAt: { type: Date },
    autoDeactivateAt: { type: Date },
    publishedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

dailyMenuSchema.index({ status: 1, date: -1 });

module.exports = mongoose.model('DailyMenu', dailyMenuSchema);
