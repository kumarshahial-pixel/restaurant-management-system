const mongoose = require('mongoose');

const foodSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    halfPrice: { type: Number, default: null, min: 0 },
    fullPrice: { type: Number, default: null, min: 0 },
    discountPrice: { type: Number, default: 0, min: 0 },
    variants: [
      {
        name: { type: String, required: true, trim: true },
        price: { type: Number, required: true, min: 0 },
        isAvailable: { type: Boolean, default: true },
      },
    ],
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    dietaryType: {
      type: String,
      enum: ['Pure Veg', 'Veg', 'Non-Veg', 'Vegan', 'Other'],
      required: true,
      default: 'Pure Veg',
    },
    spiceLevel: {
      type: String,
      enum: ['Mild', 'Medium', 'Hot', 'Extra Spicy'],
      default: 'Medium',
    },
    prepTimeMinutes: { type: Number, default: 20 },
    calories: { type: Number, default: 350 },
    ingredients: [{ type: String }],
    customizations: [
      {
        name: { type: String, required: true },
        options: [
          {
            label: { type: String, required: true },
            extraPrice: { type: Number, default: 0 },
          },
        ],
      },
    ],
    isAvailable: { type: Boolean, default: true },
    isOutOfStock: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    isTodaysSpecial: { type: Boolean, default: false },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    numReviews: { type: Number, default: 0 },
    orderCount: { type: Number, default: 0 },
    tags: [{ type: String }],
  },
  { timestamps: true }
);

foodSchema.index({ name: 'text', description: 'text', tags: 'text' });

module.exports = mongoose.model('Food', foodSchema);
