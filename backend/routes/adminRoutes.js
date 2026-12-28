const express = require('express');
const QRCode = require('qrcode');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Order = require('../models/Order');
const Reservation = require('../models/Reservation');
const Payment = require('../models/Payment');
const Food = require('../models/Food');
const Notification = require('../models/Notification');
const Membership = require('../models/Membership');
const LoyaltyPoints = require('../models/LoyaltyPoints');
const RestaurantSettings = require('../models/RestaurantSettings');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// PUBLIC: Restaurant Settings & Announcements
router.get('/settings', async (req, res, next) => {
  try {
    let settings = await RestaurantSettings.findOne();
    if (!settings) settings = await RestaurantSettings.create({});
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Update critical settings & timings
router.put('/settings', protect, authorize('admin'), async (req, res, next) => {
  try {
    let settings = await RestaurantSettings.findOne();
    if (!settings) settings = new RestaurantSettings();
    Object.assign(settings, req.body);
    await settings.save();
    res.json(settings);
  } catch (err) {
    next(err);
  }
});

// PUBLIC: Membership tiers
router.get('/memberships', async (req, res, next) => {
  try {
    const tiers = await Membership.find().sort({ minPoints: 1 });
    res.json(tiers);
  } catch (err) {
    next(err);
  }
});

// CUSTOMER: My loyalty history
router.get('/loyalty/my', protect, async (req, res, next) => {
  try {
    const history = await LoyaltyPoints.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ points: req.user.loyaltyPoints, tier: req.user.membershipTier, history });
  } catch (err) {
    next(err);
  }
});

// PUBLIC/AUTH: Notifications
router.get('/notifications', protect, async (req, res, next) => {
  try {
    const notifications = await Notification.find({
      $or: [{ user: req.user._id }, { targetRole: 'all' }, { targetRole: req.user.role }],
    })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json(notifications);
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', protect, async (req, res, next) => {
  try {
    const notif = await Notification.findByIdAndUpdate(req.params.id, { isRead: true }, { new: true });
    res.json(notif);
  } catch (err) {
    next(err);
  }
});

// PUBLIC: QR Code Generator for Menu or Table Ordering
router.get('/qr-menu', async (req, res, next) => {
  try {
    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
    const table = req.query.table ? `?table=${encodeURIComponent(req.query.table)}` : '';
    const targetUrl = `${clientUrl}/todays-menu${table}`;
    const qrDataUrl = await QRCode.toDataURL(targetUrl);
    res.json({ url: targetUrl, qrDataUrl });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Dashboard Analytics
router.get('/analytics', protect, authorize('admin'), async (req, res, next) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);

    const [
      orders,
      totalCustomers,
      totalFoodItems,
      totalReservations,
      popularFoods,
      recentBookings,
    ] = await Promise.all([
      Order.find({ status: { $ne: 'Cancelled' } }),
      User.countDocuments({ role: 'customer' }),
      Food.countDocuments(),
      Reservation.countDocuments(),
      Food.find().sort({ orderCount: -1 }).limit(5).select('name price orderCount image rating dietaryType'),
      Reservation.find().populate('table').sort({ createdAt: -1 }).limit(6),
    ]);

    const totalRevenue = orders.reduce((s, o) => s + o.totalAmount, 0);
    const todaySales = orders
      .filter((o) => new Date(o.createdAt) >= todayStart)
      .reduce((s, o) => s + o.totalAmount, 0);
    const monthlyRevenue = orders
      .filter((o) => new Date(o.createdAt) >= monthStart)
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = orders.filter((o) => ['Placed', 'Confirmed', 'Preparing', 'Ready'].includes(o.status)).length;
    const completedOrders = orders.filter((o) => o.status === 'Completed').length;

    // Last 7 days revenue chart
    const revenueChart = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const dayRev = orders
        .filter((o) => new Date(o.createdAt).toISOString().split('T')[0] === dayStr)
        .reduce((s, o) => s + o.totalAmount, 0);
      const dayOrd = orders.filter((o) => new Date(o.createdAt).toISOString().split('T')[0] === dayStr).length;
      revenueChart.push({ day: dayLabel, revenue: dayRev, orders: dayOrd });
    }

    res.json({
      totalRevenue,
      totalOrders: orders.length,
      totalCustomers,
      totalFoodItems,
      totalReservations,
      pendingOrders,
      completedOrders,
      todaySales,
      monthlyRevenue,
      popularFoods,
      recentBookings,
      revenueChart,
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Customers list
router.get('/customers', protect, authorize('admin'), async (req, res, next) => {
  try {
    const customers = await User.find({ role: 'customer' }).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Payments list & Refunds (Manager CANNOT access payment secrets/refunds)
router.get('/payments', protect, authorize('admin'), async (req, res, next) => {
  try {
    const payments = await Payment.find()
      .populate('user', 'name email')
      .populate('order', 'orderNumber totalAmount')
      .sort({ createdAt: -1 });
    res.json(payments);
  } catch (err) {
    next(err);
  }
});

router.post('/payments/:id/refund', protect, authorize('admin'), async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    payment.status = 'Refunded';
    payment.refundAmount = req.body.amount || payment.amount;
    payment.refundId = `REF-${Date.now().toString().slice(-6)}`;
    await payment.save();
    if (payment.order) {
      await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'Refunded', status: 'Cancelled' });
    }
    res.json(payment);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Staff Management
router.get('/staff', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const staff = await Staff.find()
      .populate('user', 'name email phone role isActive')
      .populate('assignedTables');
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

router.post('/staff', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { name, email, phone, password, department, shift, role = 'staff' } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ message: 'Email already exists' });

    const user = await User.create({
      name,
      email,
      phone,
      password: password || 'Chilli@2026',
      role: role === 'kitchen' ? 'kitchen' : 'staff',
    });

    const staff = await Staff.create({
      user: user._id,
      employeeId: `CE-STF-${Math.floor(100 + Math.random() * 900)}`,
      department: department || 'Service',
      shift: shift || 'Full Day',
    });

    res.status(201).json(await staff.populate('user', 'name email phone role'));
  } catch (err) {
    next(err);
  }
});

router.post('/staff/:id/tasks', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    staff.tasks.push(req.body);
    await staff.save();
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

router.patch('/staff/:staffId/tasks/:taskId', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.staffId);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    const task = staff.tasks.id(req.params.taskId);
    if (!task) return res.status(404).json({ message: 'Task not found' });
    task.status = req.body.status || task.status;
    await staff.save();
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

// ADMIN GUARDRAIL: Prevent anyone (especially Manager) from deleting primary owner/Admin
router.delete('/users/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found' });
    if (target.isPrimaryOwner || target.role === 'admin') {
      return res.status(403).json({ message: 'Primary Admin/Owner account cannot be deleted' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
