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

const parseNumericField = (val, fieldLabel) => {
  if (val === undefined || val === null || val === '') return { empty: true, value: null };
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) {
    return { error: `${fieldLabel} must be a valid non-negative number.` };
  }
  return { empty: false, value: num };
};

const parseVariantsInput = (rawVariants) => {
  let list = rawVariants;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return { error: 'Invalid variants format.' };
    }
  }
  if (!Array.isArray(list)) return { variants: [] };
  const cleaned = [];
  for (const v of list) {
    const name = String(v?.name || '').trim();
    if (!name) return { error: 'Each variant must have a name.' };
    const p = Number(v?.price);
    if (v?.price === '' || v?.price === undefined || v?.price === null || !Number.isFinite(p) || p < 0) {
      return { error: `Variant "${name}" must have a valid non-negative price.` };
    }
    cleaned.push({
      name,
      price: p,
      isAvailable: v?.isAvailable !== undefined ? Boolean(v.isAvailable) : true,
    });
  }
  return { variants: cleaned };
};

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
      if (data.variants !== undefined) {
        const parsed = parseVariantsInput(data.variants);
        if (parsed.error) return res.status(400).json({ message: parsed.error });
        data.variants = parsed.variants;
      }
      const priceCheck = parseNumericField(data.price, 'Price');
      if (priceCheck.error) return res.status(400).json({ message: priceCheck.error });
      if (priceCheck.empty) {
        if (Array.isArray(data.variants) && data.variants.length > 0) {
          data.price = Math.min(...data.variants.map((v) => v.price));
        } else {
          return res.status(400).json({ message: 'Price is required.' });
        }
      } else {
        data.price = priceCheck.value;
      }
      for (const optField of ['halfPrice', 'fullPrice', 'discountPrice']) {
        if (data[optField] !== undefined) {
          const chk = parseNumericField(data[optField], optField);
          if (chk.error) return res.status(400).json({ message: chk.error });
          if (chk.empty) {
            data[optField] = optField === 'discountPrice' ? 0 : null;
          } else {
            data[optField] = chk.value;
          }
        }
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
      if (data.variants !== undefined) {
        const parsed = parseVariantsInput(data.variants);
        if (parsed.error) return res.status(400).json({ message: parsed.error });
        data.variants = parsed.variants;
      }
      if (data.price !== undefined) {
        const priceCheck = parseNumericField(data.price, 'Price');
        if (priceCheck.error) return res.status(400).json({ message: priceCheck.error });
        if (priceCheck.empty) {
          if (Array.isArray(data.variants) && data.variants.length > 0) {
            data.price = Math.min(...data.variants.map((v) => v.price));
          } else {
            return res.status(400).json({ message: 'Price cannot be empty.' });
          }
        } else {
          data.price = priceCheck.value;
        }
      }
      for (const optField of ['halfPrice', 'fullPrice', 'discountPrice']) {
        if (data[optField] !== undefined) {
          const chk = parseNumericField(data[optField], optField);
          if (chk.error) return res.status(400).json({ message: chk.error });
          if (chk.empty) {
            data[optField] = optField === 'discountPrice' ? 0 : null;
          } else {
            data[optField] = chk.value;
          }
        }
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
