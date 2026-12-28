const express = require('express');
const DailyMenu = require('../models/DailyMenu');
const WeeklyMenu = require('../models/WeeklyMenu');
const Notification = require('../models/Notification');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Helper: auto-activate scheduled menus if their autoActivateAt <= now
const runAutoActivation = async (io) => {
  const now = new Date();
  const dueMenus = await DailyMenu.find({
    status: 'scheduled',
    autoActivate: true,
    autoActivateAt: { $lte: now },
  }).sort({ autoActivateAt: -1 });

  if (dueMenus.length > 0) {
    const target = dueMenus[0];
    await DailyMenu.updateMany({ status: 'published', _id: { $ne: target._id } }, { status: 'archived' });
    target.status = 'published';
    target.publishedAt = now;
    await target.save();
    if (io) io.emit('menu:published', { menuId: target._id, title: target.title });
  }
};

// PROTECTED: Customer Today's Published Menu ONLY (never unpublished!)
router.get('/today', protect, async (req, res, next) => {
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

// PROTECTED: Weekly Menu
router.get('/weekly', protect, async (req, res, next) => {
  try {
    const weekly = await WeeklyMenu.findOne({ isActive: true })
      .sort({ createdAt: -1 })
      .populate('days.Monday days.Tuesday days.Wednesday days.Thursday days.Friday days.Saturday days.Sunday');
    res.json(weekly || null);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Get all daily menus (draft, scheduled, published, archived)
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    await runAutoActivation(req.app.get('io'));
    const menus = await DailyMenu.find()
      .sort({ createdAt: -1 })
      .populate('items.food')
      .populate('publishedBy', 'name role')
      .populate('createdBy', 'name role');
    res.json(menus);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Create daily menu
router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const menu = await DailyMenu.create({
      ...req.body,
      createdBy: req.user._id,
    });
    const populated = await menu.populate('items.food');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Update daily menu
router.put('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const menu = await DailyMenu.findByIdAndUpdate(req.params.id, req.body, { new: true }).populate('items.food');
    if (!menu) return res.status(404).json({ message: 'Daily menu not found' });
    res.json(menu);
  } catch (err) {
    next(err);
  }
});

// ADMIN: PUBLISH TODAY'S MENU (archives previous published menu, publishes selected)
router.post('/:id/publish', protect, authorize('admin'), async (req, res, next) => {
  try {
    const target = await DailyMenu.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'Daily menu not found' });

    await DailyMenu.updateMany(
      { status: 'published', _id: { $ne: target._id } },
      { status: 'archived' }
    );

    target.status = 'published';
    target.publishedAt = new Date();
    target.publishedBy = req.user._id;
    await target.save();

    const populated = await DailyMenu.findById(target._id)
      .populate({ path: 'items.food', populate: { path: 'category' } })
      .populate('publishedBy', 'name role');

    await Notification.create({
      targetRole: 'all',
      title: "Today's Menu Published!",
      message: `${req.user.name} published "${target.title}". Check out today's fresh dishes!`,
      type: 'menu',
      link: '/todays-menu',
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('menu:published', {
        menu: populated,
        publishedBy: req.user.name,
        message: 'Published Successfully',
      });
    }

    res.json({ message: 'Published Successfully', menu: populated });
  } catch (err) {
    next(err);
  }
});

// ADMIN: UNPUBLISH MENU
router.post('/:id/unpublish', protect, authorize('admin'), async (req, res, next) => {
  try {
    const target = await DailyMenu.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'Daily menu not found' });

    target.status = 'draft';
    await target.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('menu:published', {
        menu: null,
        message: 'Menu Unpublished',
      });
    }

    res.json({ message: 'Menu Unpublished', menu: target });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Delete daily menu
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    await DailyMenu.findByIdAndDelete(req.params.id);
    res.json({ message: 'Daily menu deleted' });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Create/Update Weekly Menu
router.post('/weekly', protect, authorize('admin'), async (req, res, next) => {
  try {
    await WeeklyMenu.updateMany({ isActive: true }, { isActive: false });
    const weekly = await WeeklyMenu.create({ ...req.body, isActive: true, createdBy: req.user._id });
    res.status(201).json(weekly);
  } catch (err) {
    next(err);
  }
});

module.exports = { router, runAutoActivation };
