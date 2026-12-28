const express = require('express');
const Category = require('../models/Category');
const Food = require('../models/Food');
const { protect, authorize } = require('../middleware/authMiddleware');
const { upload, uploadImage } = require('../utils/upload');

const router = express.Router();

const toSlug = (str) =>
  str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') +
  '-' +
  Math.floor(100 + Math.random() * 900);

// --- CATEGORIES (Protected: login-first) ---
router.get('/categories', protect, async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 });
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

router.post('/categories', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { name, description, image, displayOrder } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const category = await Category.create({ name, slug, description, image, displayOrder });
    res.status(201).json(category);
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    await Category.findByIdAndDelete(req.params.id);
    res.json({ message: 'Category deleted' });
  } catch (err) {
    next(err);
  }
});

// --- FOODS (Protected: login-first) ---
router.get('/', protect, async (req, res, next) => {
  try {
    const { search, category, dietaryType, minPrice, maxPrice, featured, availableOnly } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } },
      ];
    }
    if (category && category !== 'all') filter.category = category;
    if (dietaryType && dietaryType !== 'All') {
      if (dietaryType === 'VegOnly') {
        filter.dietaryType = { $in: ['Pure Veg', 'Veg', 'Vegan'] };
      } else {
        filter.dietaryType = dietaryType;
      }
    }
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (featured === 'true') filter.isFeatured = true;
    if (availableOnly === 'true') {
      filter.isAvailable = true;
      filter.isOutOfStock = false;
    }

    const foods = await Food.find(filter).populate('category').sort({ isFeatured: -1, orderCount: -1, createdAt: -1 });
    res.json(foods);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', protect, async (req, res, next) => {
  try {
    const food = await Food.findById(req.params.id).populate('category');
    if (!food) return res.status(404).json({ message: 'Food item not found' });
    res.json(food);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  protect,
  authorize('admin'),
  upload.single('imageFile'),
  async (req, res, next) => {
    try {
      const data = { ...req.body };
      if (req.file) {
        data.image = await uploadImage(req.file.path);
      }
      if (!data.image) {
        data.image = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80';
      }
      if (typeof data.customizations === 'string') {
        try {
          data.customizations = JSON.parse(data.customizations);
        } catch {
          data.customizations = [];
        }
      }
      if (typeof data.ingredients === 'string') {
        data.ingredients = data.ingredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      data.slug = toSlug(data.name);
      const food = await Food.create(data);
      const populated = await food.populate('category');
      res.status(201).json(populated);
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  upload.single('imageFile'),
  async (req, res, next) => {
    try {
      const data = { ...req.body };
      if (req.file) {
        data.image = await uploadImage(req.file.path);
      }
      if (typeof data.customizations === 'string') {
        try {
          data.customizations = JSON.parse(data.customizations);
        } catch {
          delete data.customizations;
        }
      }
      if (typeof data.ingredients === 'string') {
        data.ingredients = data.ingredients
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      const food = await Food.findByIdAndUpdate(req.params.id, data, { new: true }).populate('category');
      if (!food) return res.status(404).json({ message: 'Food item not found' });
      res.json(food);
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/:id/stock', protect, authorize('admin'), async (req, res, next) => {
  try {
    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ message: 'Food item not found' });
    food.isOutOfStock = req.body.isOutOfStock !== undefined ? req.body.isOutOfStock : !food.isOutOfStock;
    if (req.body.isAvailable !== undefined) food.isAvailable = req.body.isAvailable;
    await food.save();
    res.json(food);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    await Food.findByIdAndDelete(req.params.id);
    res.json({ message: 'Food item deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
