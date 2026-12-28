const express = require('express');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Food = require('../models/Food');
const DailyMenu = require('../models/DailyMenu');
const { runAutoActivation } = require('./dailyMenuRoutes');

const router = express.Router();

// GET /api/menu - Public menu endpoint returning categories and food items
router.get('/', async (req, res, next) => {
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

    const [categories, items] = await Promise.all([
      Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 }),
      Food.find(filter).populate('category').sort({ isFeatured: -1, orderCount: -1, createdAt: -1 }),
    ]);

    res.json({
      success: true,
      count: items.length,
      categories,
      items,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/menu/categories - Public active menu categories
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, name: 1 });
    res.json(categories);
  } catch (err) {
    next(err);
  }
});

// GET /api/menu/today - Public today's published daily menu
router.get('/today', async (req, res, next) => {
  try {
    await runAutoActivation(req.app.get('io'));
    const menu = await DailyMenu.findOne({ status: 'published' })
      .sort({ publishedAt: -1 })
      .populate({
        path: 'items.food',
        populate: { path: 'category' },
      })
      .populate('publishedBy', 'name role');

    res.json(menu || null);
  } catch (err) {
    next(err);
  }
});

// GET /api/menu/:id - Public single menu item details
router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    const food = await Food.findById(req.params.id).populate('category');
    if (!food) return res.status(404).json({ message: 'Menu item not found' });
    res.json(food);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
