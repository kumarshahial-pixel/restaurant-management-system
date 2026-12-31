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
const Coupon = require('../models/Coupon');
const { protect, authorize } = require('../middleware/authMiddleware');
const { upload, uploadImage } = require('../utils/upload');
const { sendPaymentStatusEmail } = require('../utils/emailService');
const { backfillMissingCustomerIds } = require('../utils/customerId');
const { permanentlyDeleteCustomerAccount } = require('../utils/accountDeletion');
const { normalizeIndianPhone } = require('../utils/phone');
const Razorpay = require('razorpay');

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

router.patch('/notifications/read-all', protect, async (req, res, next) => {
  try {
    await Notification.updateMany(
      {
        $or: [{ user: req.user._id }, { targetRole: 'all' }, { targetRole: req.user.role }],
        isRead: false,
      },
      { isRead: true }
    );
    res.json({ message: 'All notifications marked as read' });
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

// Helper: Get current IST date parts & UTC Date boundaries for IST
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const toIST = (d = new Date()) => new Date(d.getTime() + IST_OFFSET_MS);
const fromIST = (istDate) => new Date(istDate.getTime() - IST_OFFSET_MS);

const getISTDayStart = (d = new Date()) => {
  const ist = toIST(d);
  ist.setUTCHours(0, 0, 0, 0);
  return fromIST(ist);
};

// ADMIN: Dashboard Analytics (Strictly collected revenue & 10 KPI cards)
router.get('/analytics', protect, authorize('admin'), async (req, res, next) => {
  try {
    const todayStart = getISTDayStart(new Date());
    const istNow = toIST(new Date());
    const monthStart = fromIST(new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1, 0, 0, 0, 0)));

    const [
      allOrders,
      totalCustomers,
      totalFoodItems,
      totalReservations,
      popularFoods,
      recentBookings,
    ] = await Promise.all([
      Order.find({ isDraft: { $ne: true } }),
      User.countDocuments({ role: 'customer' }),
      Food.countDocuments(),
      Reservation.countDocuments(),
      Food.find().sort({ orderCount: -1 }).limit(5).select('name price orderCount image rating dietaryType'),
      Reservation.find().populate('table').sort({ createdAt: -1 }).limit(6),
    ]);

    const paidOrders = allOrders.filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled');
    const totalRevenue = paidOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const todaySales = paidOrders
      .filter((o) => new Date(o.createdAt) >= todayStart)
      .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const todayOrders = allOrders.filter((o) => new Date(o.createdAt) >= todayStart).length;
    const monthlyRevenue = paidOrders
      .filter((o) => new Date(o.createdAt) >= monthStart)
      .reduce((s, o) => s + Number(o.totalAmount || 0), 0);

    const pendingOrders = allOrders.filter((o) =>
      ['Order Placed', 'Pending', 'Placed'].includes(o.status)
    ).length;
    const confirmedOrders = allOrders.filter((o) => o.status === 'Confirmed').length;
    const preparingOrders = allOrders.filter((o) =>
      ['Preparing', 'Ready', 'Ready for Pickup', 'Out for Delivery'].includes(o.status)
    ).length;
    const deliveredOrders = allOrders.filter((o) => ['Completed', 'Delivered'].includes(o.status)).length;
    const cancelledOrders = allOrders.filter((o) => o.status === 'Cancelled').length;
    const pendingQrPayments = allOrders.filter(
      (o) => ['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Pending Verification'
    ).length;
    const verifiedQrPayments = allOrders.filter(
      (o) => ['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Paid'
    ).length;

    // Last 7 days collected revenue chart
    const revenueChart = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const dayKey = toIST(d).toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short' });
      const dayRev = paidOrders
        .filter((o) => toIST(new Date(o.createdAt)).toISOString().split('T')[0] === dayKey)
        .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
      const dayOrd = allOrders.filter(
        (o) => toIST(new Date(o.createdAt)).toISOString().split('T')[0] === dayKey
      ).length;
      revenueChart.push({ day: dayLabel, revenue: dayRev, orders: dayOrd });
    }

    res.json({
      totalRevenue,
      totalOrders: allOrders.length,
      todayOrders,
      totalCustomers,
      totalFoodItems,
      totalReservations,
      pendingOrders,
      confirmedOrders,
      preparingOrders,
      deliveredOrders,
      completedOrders: deliveredOrders,
      cancelledOrders,
      pendingQrPayments,
      verifiedQrPayments,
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

const aggregatePeriodStats = async (startDate, endDate) => {
  const match = startDate && endDate ? { createdAt: { $gte: startDate, $lte: endDate } } : {};
  const [summary] = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        paidOrders: {
          $sum: {
            $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0],
          },
        },
        pendingPayments: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Cancelled'] },
                  {
                    $or: [
                      { $eq: ['$paymentStatus', 'Pending Verification'] },
                      { $and: [{ $eq: ['$paymentMethod', 'COD'] }, { $eq: ['$paymentStatus', 'Pending'] }] },
                    ],
                  },
                ],
              },
              1,
              0,
            ],
          },
        },
        cancelledOrders: {
          $sum: {
            $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0],
          },
        },
        netRevenue: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] },
              '$totalAmount',
              0,
            ],
          },
        },
        refundsTotal: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'Refunded'] }, '$totalAmount', 0],
          },
        },
        refundedOrders: {
          $sum: {
            $cond: [{ $eq: ['$paymentStatus', 'Refunded'] }, 1, 0],
          },
        },
      },
    },
  ]);

  const netRevenue = summary?.netRevenue || 0;
  const refundsTotal = summary?.refundsTotal || 0;
  return {
    netRevenue,
    refundsTotal,
    grossRevenue: netRevenue + refundsTotal,
    totalOrders: summary?.totalOrders || 0,
    paidOrders: summary?.paidOrders || 0,
    pendingPayments: summary?.pendingPayments || 0,
    cancelledOrders: summary?.cancelledOrders || 0,
    refundedOrders: summary?.refundedOrders || 0,
  };
};

const calcGrowth = (curr, prev) => {
  if (!prev) return curr > 0 ? 100 : 0;
  return Number((((curr - prev) / prev) * 100).toFixed(1));
};

// ADMIN ONLY: Weekly, Monthly, Yearly & Custom Revenue Analytics (MongoDB Aggregation)
router.get('/revenue-analytics', protect, authorize('admin'), async (req, res, next) => {
  try {
    const istNow = toIST(new Date());
    const currentIstYear = istNow.getUTCFullYear();
    const {
      preset = 'this_week',
      startDate,
      endDate,
      year = String(currentIstYear),
      month = 'all',
    } = req.query;

    const selectedYear = Number(year) || currentIstYear;
    const isAllMonths = month === 'all' || !month;
    const selectedMonth = isAllMonths ? null : Math.min(12, Math.max(1, Number(month)));

    // Selected Year & Month boundaries (IST)
    const selYearStartIST = new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0));
    const selYearEndIST = new Date(Date.UTC(selectedYear, 11, 31, 23, 59, 59, 999));

    const selPeriodStartIST = isAllMonths
      ? selYearStartIST
      : new Date(Date.UTC(selectedYear, selectedMonth - 1, 1, 0, 0, 0, 0));
    const selPeriodEndIST = isAllMonths
      ? selYearEndIST
      : new Date(Date.UTC(selectedYear, selectedMonth, 0, 23, 59, 59, 999));

    const prevPeriodStartIST = isAllMonths
      ? new Date(Date.UTC(selectedYear - 1, 0, 1, 0, 0, 0, 0))
      : new Date(Date.UTC(selectedYear, selectedMonth - 2, 1, 0, 0, 0, 0));
    const prevPeriodEndIST = isAllMonths
      ? new Date(Date.UTC(selectedYear - 1, 11, 31, 23, 59, 59, 999))
      : new Date(Date.UTC(selectedYear, selectedMonth - 1, 0, 23, 59, 59, 999));

    // Current Week (Monday to Sunday IST)
    const dayOfWeek = istNow.getUTCDay(); // 0=Sun..6=Sat
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const thisWeekStartIST = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() - diffToMon, 0, 0, 0, 0));
    const thisWeekEndIST = new Date(Date.UTC(thisWeekStartIST.getUTCFullYear(), thisWeekStartIST.getUTCMonth(), thisWeekStartIST.getUTCDate() + 6, 23, 59, 59, 999));
    const prevWeekStartIST = new Date(thisWeekStartIST.getTime() - 7 * 86400000);
    const prevWeekEndIST = new Date(thisWeekEndIST.getTime() - 7 * 86400000);

    // Current Month
    const thisMonthStartIST = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 1, 0, 0, 0, 0));
    const thisMonthEndIST = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth() + 1, 0, 23, 59, 59, 999));
    const prevMonthStartIST = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth() - 1, 1, 0, 0, 0, 0));
    const prevMonthEndIST = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), 0, 23, 59, 59, 999));

    // Current Year
    const thisYearStartIST = new Date(Date.UTC(istNow.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
    const thisYearEndIST = new Date(Date.UTC(istNow.getUTCFullYear(), 11, 31, 23, 59, 59, 999));
    const prevYearStartIST = new Date(Date.UTC(istNow.getUTCFullYear() - 1, 0, 1, 0, 0, 0, 0));
    const prevYearEndIST = new Date(Date.UTC(istNow.getUTCFullYear() - 1, 11, 31, 23, 59, 59, 999));

    // Determine Filtered Range
    let filterStart = fromIST(thisWeekStartIST);
    let filterEnd = fromIST(thisWeekEndIST);
    if (preset === 'last_week') {
      filterStart = fromIST(prevWeekStartIST);
      filterEnd = fromIST(prevWeekEndIST);
    } else if (preset === 'this_month') {
      filterStart = fromIST(thisMonthStartIST);
      filterEnd = fromIST(thisMonthEndIST);
    } else if (preset === 'last_month') {
      filterStart = fromIST(prevMonthStartIST);
      filterEnd = fromIST(prevMonthEndIST);
    } else if (preset === 'this_year') {
      filterStart = fromIST(thisYearStartIST);
      filterEnd = fromIST(thisYearEndIST);
    } else if (preset === 'last_year') {
      filterStart = fromIST(prevYearStartIST);
      filterEnd = fromIST(prevYearEndIST);
    } else if (preset === 'custom' && startDate && endDate) {
      const s = new Date(`${startDate}T00:00:00+05:30`);
      const e = new Date(`${endDate}T23:59:59.999+05:30`);
      if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
        filterStart = s;
        filterEnd = e;
      }
    }

    const [
      currWeekStats,
      prevWeekStats,
      currMonthStats,
      prevMonthStats,
      currYearStats,
      prevYearStats,
      filteredStats,
      weekDailyAgg,
      monthDailyAgg,
      yearMonthlyAgg,
      filteredDailyAgg,
      paymentMethodAgg,
      allTimeStats,
      selectedPeriodStats,
      prevSelectedPeriodStats,
      selectedYearMonthlyAgg,
      distinctYearsAgg,
    ] = await Promise.all([
      aggregatePeriodStats(fromIST(thisWeekStartIST), fromIST(thisWeekEndIST)),
      aggregatePeriodStats(fromIST(prevWeekStartIST), fromIST(prevWeekEndIST)),
      aggregatePeriodStats(fromIST(thisMonthStartIST), fromIST(thisMonthEndIST)),
      aggregatePeriodStats(fromIST(prevMonthStartIST), fromIST(prevMonthEndIST)),
      aggregatePeriodStats(fromIST(thisYearStartIST), fromIST(thisYearEndIST)),
      aggregatePeriodStats(fromIST(prevYearStartIST), fromIST(prevYearEndIST)),
      aggregatePeriodStats(filterStart, filterEnd),
      Order.aggregate([
        { $match: { createdAt: { $gte: fromIST(thisWeekStartIST), $lte: fromIST(thisWeekEndIST) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: fromIST(thisMonthStartIST), $lte: fromIST(thisMonthEndIST) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: fromIST(thisYearStartIST), $lte: fromIST(thisYearEndIST) } } },
        {
          $group: {
            _id: { $month: { date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: filterStart, $lte: filterEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: filterStart, $lte: filterEnd },
            paymentStatus: 'Paid',
            status: { $ne: 'Cancelled' },
          },
        },
        {
          $group: {
            _id: '$paymentMethod',
            revenue: { $sum: '$totalAmount' },
            count: { $sum: 1 },
          },
        },
      ]),
      aggregatePeriodStats(null, null),
      aggregatePeriodStats(fromIST(selPeriodStartIST), fromIST(selPeriodEndIST)),
      aggregatePeriodStats(fromIST(prevPeriodStartIST), fromIST(prevPeriodEndIST)),
      Order.aggregate([
        { $match: { createdAt: { $gte: fromIST(selYearStartIST), $lte: fromIST(selYearEndIST) } } },
        {
          $group: {
            _id: { $month: { date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $group: { _id: { $year: { date: '$createdAt', timezone: 'Asia/Kolkata' } } } },
      ]),
    ]);

    const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekMap = new Map(weekDailyAgg.map((d) => [d._id, d]));
    const weeklySeries = WEEK_LABELS.map((label, idx) => {
      const dayIst = new Date(thisWeekStartIST.getTime() + idx * 86400000);
      const key = dayIst.toISOString().split('T')[0];
      const rec = weekMap.get(key);
      return { day: label, date: key, revenue: rec?.revenue || 0, orders: rec?.orders || 0, paidOrders: rec?.paidOrders || 0 };
    });

    const daysInMonth = thisMonthEndIST.getUTCDate();
    const monthMap = new Map(monthDailyAgg.map((d) => [d._id, d]));
    const monthlySeries = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dIst = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), day));
      const key = dIst.toISOString().split('T')[0];
      const rec = monthMap.get(key);
      monthlySeries.push({
        day: String(day).padStart(2, '0'),
        date: key,
        revenue: rec?.revenue || 0,
        orders: rec?.orders || 0,
        paidOrders: rec?.paidOrders || 0,
      });
    }

    const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const yearMap = new Map(yearMonthlyAgg.map((m) => [m._id, m]));
    const yearlySeries = MONTH_LABELS.map((label, idx) => {
      const rec = yearMap.get(idx + 1);
      return {
        month: label,
        revenue: rec?.revenue || 0,
        orders: rec?.orders || 0,
        paidOrders: rec?.paidOrders || 0,
      };
    });

    const selYearMap = new Map(selectedYearMonthlyAgg.map((m) => [m._id, m]));
    const selectedYearMonthlySeries = MONTH_LABELS.map((label, idx) => {
      const rec = selYearMap.get(idx + 1);
      return {
        month: label,
        revenue: rec?.revenue || 0,
        orders: rec?.orders || 0,
        paidOrders: rec?.paidOrders || 0,
      };
    });

    const dbYears = distinctYearsAgg.map((y) => y._id).filter(Boolean);
    const availableYears = Array.from(new Set([2024, 2025, 2026, 2027, ...dbYears])).sort((a, b) => b - a);

    res.json({
      availableYears,
      allTime: allTimeStats,
      selectedPeriod: {
        year: selectedYear,
        month: isAllMonths ? 'all' : selectedMonth,
        label: isAllMonths ? `Full Year ${selectedYear}` : `${MONTH_LABELS[selectedMonth - 1]} ${selectedYear}`,
        ...selectedPeriodStats,
        previousRevenue: prevSelectedPeriodStats.netRevenue,
        growthPercent: calcGrowth(selectedPeriodStats.netRevenue, prevSelectedPeriodStats.netRevenue),
      },
      selectedYearMonthlySeries,
      weekly: {
        ...currWeekStats,
        previousRevenue: prevWeekStats.netRevenue,
        growthPercent: calcGrowth(currWeekStats.netRevenue, prevWeekStats.netRevenue),
        series: weeklySeries,
      },
      monthly: {
        ...currMonthStats,
        previousRevenue: prevMonthStats.netRevenue,
        growthPercent: calcGrowth(currMonthStats.netRevenue, prevMonthStats.netRevenue),
        series: monthlySeries,
      },
      yearly: {
        ...currYearStats,
        previousRevenue: prevYearStats.netRevenue,
        growthPercent: calcGrowth(currYearStats.netRevenue, prevYearStats.netRevenue),
        series: yearlySeries,
      },
      filtered: {
        preset,
        ...filteredStats,
        dailySeries: filteredDailyAgg.map((d) => ({
          date: d._id,
          revenue: d.revenue,
          orders: d.orders,
          paidOrders: d.paidOrders,
        })),
        paymentMethodBreakdown: paymentMethodAgg.map((p) => ({
          method: p._id,
          revenue: p.revenue,
          count: p.count,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Monthly / Yearly / All-Time Sales & Popularity Report (MongoDB Aggregation)
router.get('/sales-report', protect, authorize('admin'), async (req, res, next) => {
  try {
    const istNow = toIST(new Date());
    const currentIstYear = istNow.getUTCFullYear();
    const { year = String(currentIstYear), month = 'all' } = req.query;

    const isAllTime = year === 'all';
    const selectedYear = isAllTime ? currentIstYear : Number(year) || currentIstYear;
    const isAllMonths = isAllTime || month === 'all' || !month;
    const selectedMonth = isAllMonths ? null : Math.min(12, Math.max(1, Number(month)));

    const MONTH_LABELS = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    let startUTC = null;
    let endUTC = null;
    let prevStartUTC = null;
    let prevEndUTC = null;

    if (!isAllTime) {
      const startIST = isAllMonths
        ? new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0))
        : new Date(Date.UTC(selectedYear, selectedMonth - 1, 1, 0, 0, 0, 0));
      const endIST = isAllMonths
        ? new Date(Date.UTC(selectedYear, 11, 31, 23, 59, 59, 999))
        : new Date(Date.UTC(selectedYear, selectedMonth, 0, 23, 59, 59, 999));
      startUTC = fromIST(startIST);
      endUTC = fromIST(endIST);

      const prevStartIST = isAllMonths
        ? new Date(Date.UTC(selectedYear - 1, 0, 1, 0, 0, 0, 0))
        : new Date(Date.UTC(selectedYear, selectedMonth - 2, 1, 0, 0, 0, 0));
      const prevEndIST = isAllMonths
        ? new Date(Date.UTC(selectedYear - 1, 11, 31, 23, 59, 59, 999))
        : new Date(Date.UTC(selectedYear, selectedMonth - 1, 0, 23, 59, 59, 999));
      prevStartUTC = fromIST(prevStartIST);
      prevEndUTC = fromIST(prevEndIST);
    }

    const selYearStartUTC = fromIST(new Date(Date.UTC(selectedYear, 0, 1, 0, 0, 0, 0)));
    const selYearEndUTC = fromIST(new Date(Date.UTC(selectedYear, 11, 31, 23, 59, 59, 999)));

    const paidMatch = {
      paymentStatus: 'Paid',
      status: { $ne: 'Cancelled' },
      ...(startUTC && endUTC ? { createdAt: { $gte: startUTC, $lte: endUTC } } : {}),
    };

    const [
      periodStats,
      prevStats,
      topItemsAgg,
      yearMonthlyAgg,
      distinctYearsAgg,
    ] = await Promise.all([
      aggregatePeriodStats(startUTC, endUTC),
      prevStartUTC && prevEndUTC ? aggregatePeriodStats(prevStartUTC, prevEndUTC) : Promise.resolve(null),
      Order.aggregate([
        { $match: paidMatch },
        { $unwind: '$items' },
        {
          $group: {
            _id: {
              food: '$items.food',
              name: '$items.name',
            },
            quantitySold: { $sum: '$items.quantity' },
            orderIds: { $addToSet: '$_id' },
            revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          },
        },
        {
          $project: {
            _id: 0,
            foodId: '$_id.food',
            name: '$_id.name',
            quantitySold: 1,
            orderCount: { $size: '$orderIds' },
            revenue: 1,
          },
        },
        { $sort: { quantitySold: -1, revenue: -1 } },
        { $limit: 25 },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: selYearStartUTC, $lte: selYearEndUTC } } },
        {
          $group: {
            _id: { $month: { date: '$createdAt', timezone: 'Asia/Kolkata' } },
            orders: { $sum: 1 },
            paidOrders: {
              $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, 1, 0] },
            },
            sales: {
              $sum: {
                $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Paid'] }, { $ne: ['$status', 'Cancelled'] }] }, '$totalAmount', 0],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $group: { _id: { $year: { date: '$createdAt', timezone: 'Asia/Kolkata' } } } },
      ]),
    ]);

    const dbYears = distinctYearsAgg.map((y) => y._id).filter(Boolean);
    const availableYears = Array.from(new Set([2024, 2025, 2026, 2027, ...dbYears])).sort((a, b) => b - a);

    const monthMap = new Map(yearMonthlyAgg.map((m) => [m._id, m]));
    const yearlyMonthlySeries = SHORT_MONTHS.map((label, idx) => {
      const rec = monthMap.get(idx + 1);
      return {
        month: label,
        sales: rec?.sales || 0,
        orders: rec?.orders || 0,
        paidOrders: rec?.paidOrders || 0,
      };
    });

    const periodLabel = isAllTime
      ? 'All-Time'
      : isAllMonths
      ? `Full Year ${selectedYear}`
      : `${MONTH_LABELS[selectedMonth - 1]} ${selectedYear}`;

    res.json({
      availableYears,
      year: isAllTime ? 'all' : selectedYear,
      month: isAllMonths ? 'all' : selectedMonth,
      periodLabel,
      totalSales: periodStats.netRevenue,
      grossSales: periodStats.grossRevenue,
      refundsTotal: periodStats.refundsTotal,
      totalOrders: periodStats.totalOrders,
      paidOrders: periodStats.paidOrders,
      pendingPayments: periodStats.pendingPayments,
      cancelledOrders: periodStats.cancelledOrders,
      previousPeriodSales: prevStats ? prevStats.netRevenue : null,
      growthPercent: prevStats ? calcGrowth(periodStats.netRevenue, prevStats.netRevenue) : null,
      topSellingItems: topItemsAgg,
      yearlyMonthlySeries,
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Customers list with actual MongoDB order analytics
router.get('/customers', protect, authorize('admin'), async (req, res, next) => {
  try {
    await backfillMissingCustomerIds();
    const [customers, allOrders] = await Promise.all([
      User.find({ role: 'customer' })
        .select('customerId name email phone createdAt isActive isBlocked blockedAt blockReason blockedByName blockHistory loyaltyPoints membershipTier')
        .sort({ createdAt: -1 })
        .lean(),
      Order.find({ user: { $ne: null }, isDraft: { $ne: true } })
        .select('user orderNumber totalAmount status paymentStatus items createdAt')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const ordersByUser = new Map();
    for (const o of allOrders) {
      const uid = String(o.user);
      if (!ordersByUser.has(uid)) ordersByUser.set(uid, []);
      ordersByUser.get(uid).push(o);
    }

    const enriched = customers.map((c) => {
      const userOrders = ordersByUser.get(String(c._id)) || [];
      let totalOrders = userOrders.length;
      let completedPaidOrders = 0;
      let cancelledOrders = 0;
      let totalAmountSpent = 0;
      let lastOrderDate = userOrders.length > 0 ? userOrders[0].createdAt : null;
      const itemCounts = new Map();

      for (const o of userOrders) {
        const isCancelled = o.status === 'Cancelled';
        const isPaid = o.paymentStatus === 'Paid' && !isCancelled;
        if (isCancelled) cancelledOrders += 1;
        if (isPaid) {
          completedPaidOrders += 1;
          totalAmountSpent += Number(o.totalAmount || 0);
        }
        if (!isCancelled && Array.isArray(o.items)) {
          for (const it of o.items) {
            const key = it.name || 'Item';
            itemCounts.set(key, (itemCounts.get(key) || 0) + Number(it.quantity || 1));
          }
        }
      }

      const topItems = Array.from(itemCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, qty]) => ({ name, qty }));

      const averageOrderValue = completedPaidOrders > 0 ? Math.round(totalAmountSpent / completedPaidOrders) : 0;

      return {
        ...c,
        totalOrders,
        completedPaidOrders,
        cancelledOrders,
        totalAmountSpent: Math.round(totalAmountSpent),
        lastOrderDate,
        averageOrderValue,
        topItems,
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Single Customer Monthly & Yearly Order Analytics
router.get('/customers/:id/analytics', protect, authorize('admin'), async (req, res, next) => {
  try {
    const customer = await User.findById(req.params.id)
      .select('customerId name email phone createdAt isActive loyaltyPoints membershipTier address')
      .lean();
    if (!customer || customer.role === 'admin') {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const nowIst = toIST(new Date());
    const selectedYear = parseInt(req.query.year, 10) || nowIst.getUTCFullYear();
    const selectedMonth = parseInt(req.query.month, 10) || nowIst.getUTCMonth() + 1; // 1-12

    const [orders, assignedCoupons] = await Promise.all([
      Order.find({ user: customer._id, isDraft: { $ne: true } }).sort({ createdAt: -1 }).lean(),
      Coupon.find({ couponScope: 'personal', assignedTo: customer._id }).sort({ createdAt: -1 }).lean(),
    ]);

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyChart = MONTH_NAMES.map((m, idx) => ({
      month: m,
      monthNum: idx + 1,
      totalOrders: 0,
      paidOrders: 0,
      cancelledOrders: 0,
      amountSpent: 0,
    }));

    const yearWiseMap = new Map();
    const selectedMonthOrders = [];
    const selectedYearOrders = [];
    const itemMap = new Map();

    let allTotalOrders = orders.length;
    let allPaidOrders = 0;
    let allCancelledOrders = 0;
    let allAmountSpent = 0;

    for (const o of orders) {
      const ist = toIST(new Date(o.createdAt));
      const y = ist.getUTCFullYear();
      const m = ist.getUTCMonth() + 1;
      const isCancelled = o.status === 'Cancelled';
      const isPaid = o.paymentStatus === 'Paid' && !isCancelled;
      const amt = Number(o.totalAmount || 0);

      if (isCancelled) allCancelledOrders += 1;
      if (isPaid) {
        allPaidOrders += 1;
        allAmountSpent += amt;
      }

      if (!isCancelled && Array.isArray(o.items)) {
        for (const it of o.items) {
          const prev = itemMap.get(it.name) || { name: it.name, qty: 0, spend: 0 };
          prev.qty += Number(it.quantity || 1);
          if (isPaid) prev.spend += Number(it.price || 0) * Number(it.quantity || 1);
          itemMap.set(it.name, prev);
        }
      }

      if (!yearWiseMap.has(y)) {
        yearWiseMap.set(y, { year: y, totalOrders: 0, paidOrders: 0, cancelledOrders: 0, amountSpent: 0 });
      }
      const yEntry = yearWiseMap.get(y);
      yEntry.totalOrders += 1;
      if (isCancelled) yEntry.cancelledOrders += 1;
      if (isPaid) {
        yEntry.paidOrders += 1;
        yEntry.amountSpent += amt;
      }

      if (y === selectedYear) {
        selectedYearOrders.push(o);
        const bucket = monthlyChart[m - 1];
        bucket.totalOrders += 1;
        if (isCancelled) bucket.cancelledOrders += 1;
        if (isPaid) {
          bucket.paidOrders += 1;
          bucket.amountSpent += amt;
        }
        if (m === selectedMonth) {
          selectedMonthOrders.push(o);
        }
      }
    }

    const monthlyStats = {
      totalOrders: selectedMonthOrders.length,
      completedPaidOrders: selectedMonthOrders.filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled').length,
      cancelledOrders: selectedMonthOrders.filter((o) => o.status === 'Cancelled').length,
      amountSpent: Math.round(
        selectedMonthOrders
          .filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled')
          .reduce((s, o) => s + Number(o.totalAmount || 0), 0)
      ),
      orders: selectedMonthOrders,
    };

    const yearlyStats = {
      totalOrders: selectedYearOrders.length,
      completedPaidOrders: selectedYearOrders.filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled').length,
      cancelledOrders: selectedYearOrders.filter((o) => o.status === 'Cancelled').length,
      amountSpent: Math.round(
        selectedYearOrders
          .filter((o) => o.paymentStatus === 'Paid' && o.status !== 'Cancelled')
          .reduce((s, o) => s + Number(o.totalAmount || 0), 0)
      ),
      monthlyChart: monthlyChart.map((b) => ({ ...b, amountSpent: Math.round(b.amountSpent) })),
    };

    const yearWiseHistory = Array.from(yearWiseMap.values())
      .map((y) => ({ ...y, amountSpent: Math.round(y.amountSpent) }))
      .sort((a, b) => b.year - a.year);

    const lastOrder = orders.length > 0 ? orders[0] : null;
    const monthsSinceReg = Math.max(
      1,
      (Date.now() - new Date(customer.createdAt).getTime()) / (1000 * 60 * 60 * 24 * 30)
    );
    const ordersPerMonth = Number((allTotalOrders / monthsSinceReg).toFixed(2));
    let avgDaysBetweenOrders = null;
    if (orders.length >= 2) {
      const spanDays =
        (new Date(orders[0].createdAt).getTime() - new Date(orders[orders.length - 1].createdAt).getTime()) /
        (1000 * 60 * 60 * 24);
      avgDaysBetweenOrders = Number((spanDays / (orders.length - 1)).toFixed(1));
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6)
      .map((it) => ({ ...it, spend: Math.round(it.spend) }));

    res.json({
      customer,
      selectedYear,
      selectedMonth,
      overall: {
        totalOrders: allTotalOrders,
        completedPaidOrders: allPaidOrders,
        cancelledOrders: allCancelledOrders,
        totalAmountSpent: Math.round(allAmountSpent),
        averageOrderValue: allPaidOrders > 0 ? Math.round(allAmountSpent / allPaidOrders) : 0,
      },
      monthlyStats,
      yearlyStats,
      yearWiseHistory,
      lastOrder,
      orderFrequency: {
        ordersPerMonth,
        avgDaysBetweenOrders,
      },
      topItems,
      assignedCoupons,
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Unified Payment Management ledger (UPI, QR, COD, Razorpay)
router.get('/payments', protect, authorize('admin'), async (req, res, next) => {
  try {
    const [orders, payments] = await Promise.all([
      Order.find({ isDraft: { $ne: true } })
        .populate('user', 'name email phone customerId')
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find().lean(),
    ]);

    const paymentByOrder = new Map();
    for (const p of payments) {
      if (p.order) paymentByOrder.set(String(p.order), p);
    }

    const ledger = orders.map((o) => {
      const p = paymentByOrder.get(String(o._id)) || null;
      const isRefunded = o.paymentStatus === 'Refunded' || p?.status === 'Refunded';
      return {
        _id: o._id,
        paymentId: p?._id || null,
        orderId: o._id,
        orderNumber: o.orderNumber,
        customerName: o.customerName || o.user?.name || 'Customer',
        customerPhone: o.customerPhone || o.user?.phone || '',
        customerEmail: o.customerEmail || o.user?.email || '',
        customerId: o.user?.customerId || '',
        amount: Number(o.totalAmount || 0),
        subtotal: Number(o.subtotal || 0),
        discountAmount: Number(o.discountAmount || 0),
        deliveryCharge: Number(o.deliveryCharge || 0),
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        orderStatus: o.status,
        transactionRef: o.utrNumber || o.upiPaymentRef || o.razorpayPaymentId || p?.utrNumber || p?.upiPaymentRef || '',
        utrNumber: o.utrNumber || p?.utrNumber || '',
        upiPaymentRef: o.upiPaymentRef || p?.upiPaymentRef || '',
        paymentScreenshot: o.paymentScreenshot || p?.screenshotUrl || '',
        paymentDate: o.paymentSubmittedAt || o.confirmedAt || o.createdAt,
        verifiedAt: o.paymentVerification?.verifiedAt || o.codCollectedAt || p?.verifiedAt || null,
        verifiedByName: o.paymentVerification?.verifiedByName || o.codCollectedByName || p?.verifiedByName || '',
        rejectionReason: o.paymentVerification?.rejectionReason || p?.rejectionReason || '',
        verificationNotes: p?.verificationNotes || '',
        verificationHistory: p?.verificationHistory || o.paymentVerification?.history || [],
        codCollectedAt: o.codCollectedAt || null,
        codCollectedByName: o.codCollectedByName || '',
        refundStatus: p?.refundStatus && p.refundStatus !== 'None' ? p.refundStatus : isRefunded ? 'Completed' : 'None',
        refundMethod: p?.refundMethod || (o.paymentMethod === 'Razorpay' ? 'Razorpay' : ['UPI', 'QR'].includes(o.paymentMethod) ? 'Manual UPI' : 'Cash'),
        refundReason: p?.refundReason || '',
        refundRequestedAt: p?.refundRequestedAt || null,
        refundProcessedAt: p?.refundProcessedAt || null,
        refundAmount: p?.refundAmount || (isRefunded ? o.totalAmount : 0),
        refundId: p?.refundId || '',
        createdAt: o.createdAt,
      };
    });

    res.json(ledger);
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Mark COD payment as collected (prevents duplicate collection)
router.post('/payments/cod/:orderId/collect', protect, authorize('admin'), async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order || order.isDraft) return res.status(404).json({ message: 'Order not found' });
    if (order.paymentMethod !== 'COD') {
      return res.status(400).json({ message: 'Only Cash on Delivery orders can be marked collected here.' });
    }
    if (order.status === 'Cancelled') {
      return res.status(400).json({ message: 'Cancelled orders cannot be marked as collected.' });
    }
    if (order.paymentStatus === 'Paid' || order.codCollectedAt) {
      return res.status(409).json({ message: 'COD payment has already been marked as collected.' });
    }

    const now = new Date();
    order.paymentStatus = 'Paid';
    order.codCollectedAt = now;
    order.codCollectedBy = req.user._id;
    order.codCollectedByName = req.user.name;
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        status: 'Verified',
        verifiedAt: now,
        verifiedBy: req.user._id,
        verifiedByName: req.user.name,
        $push: {
          verificationHistory: {
            action: 'COD Collected',
            adminId: req.user._id,
            adminName: req.user.name,
            note: `COD cash ₹${order.totalAmount} collected`,
            at: now,
          },
        },
      },
      { upsert: true }
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${order.user}`).emit('order:updated', order);
      io.to('role:admin').emit('order:updated', order);
    }

    res.json({ message: `COD payment ₹${order.totalAmount} marked as collected.`, order });
  } catch (err) {
    next(err);
  }
});

router.patch('/payments/:id/notes', protect, authorize('admin'), async (req, res, next) => {
  try {
    const notes = String(req.body.notes || '').trim();
    let payment = await Payment.findById(req.params.id);
    if (!payment) payment = await Payment.findOne({ order: req.params.id });
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });

    payment.verificationNotes = notes;
    payment.verificationHistory.push({
      action: 'Note Added',
      adminId: req.user._id,
      adminName: req.user.name,
      note: notes || 'Internal note updated',
      at: new Date(),
    });
    await payment.save();
    res.json(payment);
  } catch (err) {
    next(err);
  }
});

router.post('/payments/:id/refund', protect, authorize('admin'), async (req, res, next) => {
  try {
    let payment = await Payment.findById(req.params.id);
    if (!payment) {
      payment = await Payment.findOne({ order: req.params.id });
    }
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });

    const { action = 'complete', amount, reason = '', manualReference = '' } = req.body || {};
    const now = new Date();
    const isGateway = payment.method === 'Razorpay' && Boolean(payment.razorpayPaymentId);
    const refundMethod = isGateway ? 'Razorpay' : ['UPI', 'QR'].includes(payment.method) ? 'Manual UPI' : 'Cash';

    if (action === 'request') {
      if (payment.status === 'Refunded' || payment.refundStatus === 'Completed') {
        return res.status(409).json({ message: 'Payment has already been refunded.' });
      }
      payment.refundStatus = 'Requested';
      payment.refundMethod = refundMethod;
      payment.refundAmount = Number(amount || payment.amount);
      payment.refundReason = String(reason || '').trim();
      payment.refundRequestedAt = now;
      payment.verificationHistory.push({
        action: 'Refund Requested',
        adminId: req.user._id,
        adminName: req.user.name,
        note: `${refundMethod} refund of ₹${payment.refundAmount} requested${reason ? `: ${reason}` : ''}`,
        at: now,
      });
      await payment.save();
      return res.json({ message: 'Refund request recorded. Mark as completed only after actual refund is processed.', payment });
    }

    if (action === 'reject') {
      payment.refundStatus = 'Rejected';
      payment.refundReason = String(reason || 'Refund request rejected').trim();
      payment.verificationHistory.push({
        action: 'Refund Rejected',
        adminId: req.user._id,
        adminName: req.user.name,
        note: payment.refundReason,
        at: now,
      });
      await payment.save();
      return res.json({ message: 'Refund request rejected.', payment });
    }

    if (payment.status === 'Refunded' || payment.refundStatus === 'Completed') {
      return res.status(409).json({ message: 'Payment has already been refunded.' });
    }

    const refundAmt = Number(amount || payment.amount);
    let gatewayRefundId = manualReference ? String(manualReference).trim() : '';

    if (isGateway) {
      if (
        process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET &&
        !process.env.RAZORPAY_KEY_ID.includes('your_key_id')
      ) {
        const rzp = new Razorpay({
          key_id: process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
        const gwRes = await rzp.payments.refund(payment.razorpayPaymentId, {
          amount: Math.round(refundAmt * 100),
          notes: { reason: reason || 'Admin initiated refund' },
        });
        gatewayRefundId = gwRes.id;
      } else if (!gatewayRefundId) {
        return res.status(400).json({
          message: 'Razorpay credentials not configured for automatic gateway refund. Provide a manual refund reference if refunded via dashboard.',
        });
      }
    }

    payment.status = 'Refunded';
    payment.refundStatus = 'Completed';
    payment.refundMethod = refundMethod;
    payment.refundAmount = refundAmt;
    payment.refundReason = String(reason || payment.refundReason || '').trim();
    payment.refundProcessedAt = now;
    payment.refundProcessedBy = req.user._id;
    payment.refundProcessedByName = req.user.name;
    payment.refundId = gatewayRefundId || `MAN-REF-${Date.now().toString().slice(-6)}`;
    payment.verificationHistory.push({
      action: 'Refund Completed',
      adminId: req.user._id,
      adminName: req.user.name,
      note: `${refundMethod} refund of ₹${refundAmt} completed (Ref: ${payment.refundId})`,
      at: now,
    });
    await payment.save();

    if (payment.order) {
      const updatedOrder = await Order.findByIdAndUpdate(
        payment.order,
        { paymentStatus: 'Refunded', status: 'Cancelled' },
        { new: true }
      );
      const io = req.app.get('io');
      if (io && updatedOrder) {
        io.to('role:admin').emit('order:updated', updatedOrder);
        if (updatedOrder.user) io.to(`user:${updatedOrder.user}`).emit('order:updated', updatedOrder);
      }
    }
    res.json({ message: `${refundMethod} refund completed.`, payment });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Staff Management
router.get('/staff', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const { month, year } = req.query;
    const nowIST = toIST(new Date());
    const targetYear = String(year || nowIST.getUTCFullYear());
    const targetMonth = String(month || String(nowIST.getUTCMonth() + 1).padStart(2, '0')).padStart(2, '0');
    const targetMonthKey = `${targetYear}-${targetMonth}`;

    const staffList = await Staff.find()
      .populate('user', 'name email phone role isActive')
      .populate('assignedTables')
      .sort({ createdAt: -1 })
      .lean();

    const todayKey = nowIST.toISOString().split('T')[0];
    const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayWeekday = WEEKDAYS[nowIST.getUTCDay()];

    const enriched = staffList.map((s) => {
      const payments = Array.isArray(s.salaryPayments) ? s.salaryPayments : [];
      const monthPayments = payments.filter((p) => p.month === targetMonthKey);
      const paidForMonth = monthPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const monthlySalary = Number(s.monthlySalary || 0);
      const remainingForMonth = Math.max(0, monthlySalary - paidForMonth);
      const totalPaidAllTime = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

      const leaves = Array.isArray(s.leaves) ? s.leaves : [];
      const activeLeaveToday = leaves.find(
        (l) => l.status === 'Approved' && l.startDate <= todayKey && l.endDate >= todayKey
      );
      const isWeeklyRestToday = s.weeklyRestDay && s.weeklyRestDay !== 'None' && s.weeklyRestDay === todayWeekday;

      let liveStatus = 'Available';
      if (s.isActive === false) liveStatus = 'Disabled';
      else if (activeLeaveToday) liveStatus = 'On Leave';
      else if (isWeeklyRestToday) liveStatus = 'Weekly Rest';
      else if (s.isOnDuty === false) liveStatus = 'Off Duty';

      return {
        ...s,
        displayName: s.fullName || s.user?.name || 'Staff Member',
        displayPhone: s.phone || s.user?.phone || '',
        displayEmail: s.email || s.user?.email || '',
        displayRole: s.roleTitle || s.department || s.user?.role || 'Staff',
        targetMonthKey,
        paidForMonth,
        remainingForMonth,
        totalPaidAllTime,
        todayKey,
        todayWeekday,
        activeLeaveToday: activeLeaveToday || null,
        isWeeklyRestToday,
        liveStatus,
        pendingLeavesCount: leaves.filter((l) => l.status === 'Pending').length,
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

router.post('/staff', protect, authorize('admin'), async (req, res, next) => {
  try {
    const {
      fullName,
      name,
      email,
      phone,
      password,
      roleTitle,
      department,
      shift,
      joiningDate,
      monthlySalary,
      role = 'staff',
      createLoginAccount = false,
    } = req.body;

    const finalName = String(fullName || name || '').trim();
    const finalPhone = String(phone || '').trim();
    const finalEmail = String(email || '').trim().toLowerCase();

    if (!finalName || !finalPhone) {
      return res.status(400).json({ message: 'Full name and mobile phone number are required.' });
    }
    const salaryNum = Number(monthlySalary);
    if (monthlySalary === undefined || monthlySalary === '' || !Number.isFinite(salaryNum) || salaryNum < 0) {
      return res.status(400).json({ message: 'Monthly salary must be a valid non-negative number.' });
    }

    let linkedUserId = undefined;
    if (createLoginAccount && finalEmail) {
      const existing = await User.findOne({ email: finalEmail });
      if (existing) return res.status(409).json({ message: 'Email already exists' });
      const user = await User.create({
        name: finalName,
        email: finalEmail,
        phone: finalPhone,
        password: password || 'Chilli@2026',
        role: role === 'kitchen' ? 'kitchen' : 'staff',
      });
      linkedUserId = user._id;
    }

    const staff = await Staff.create({
      ...(linkedUserId ? { user: linkedUserId } : {}),
      employeeId: `CE-STF-${Date.now().toString().slice(-5)}`,
      fullName: finalName,
      phone: finalPhone,
      email: finalEmail,
      roleTitle: String(roleTitle || department || 'Kitchen Staff').trim(),
      department: ['Service', 'Kitchen', 'Cleaning', 'Host', 'Delivery', 'Management'].includes(department)
        ? department
        : 'Service',
      shift: shift || 'Full Day',
      joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
      monthlySalary: salaryNum,
      isActive: true,
    });

    res.status(201).json(staff);
  } catch (err) {
    next(err);
  }
});

router.put('/staff/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const { fullName, phone, email, roleTitle, department, shift, joiningDate, monthlySalary, isActive } = req.body;
    if (fullName !== undefined) staff.fullName = String(fullName).trim();
    if (phone !== undefined) staff.phone = String(phone).trim();
    if (email !== undefined) staff.email = String(email).trim().toLowerCase();
    if (roleTitle !== undefined) staff.roleTitle = String(roleTitle).trim();
    if (department !== undefined) staff.department = department;
    if (shift !== undefined) staff.shift = shift;
    if (joiningDate !== undefined) staff.joiningDate = new Date(joiningDate);
    if (monthlySalary !== undefined) {
      const salaryNum = Number(monthlySalary);
      if (monthlySalary === '' || !Number.isFinite(salaryNum) || salaryNum < 0) {
        return res.status(400).json({ message: 'Monthly salary must be a valid non-negative number.' });
      }
      staff.monthlySalary = salaryNum;
    }
    if (isActive !== undefined) staff.isActive = Boolean(isActive);

    await staff.save();
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

router.post('/staff/:id/salary', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const { month, amount, paymentDate, paymentMethod = 'Cash', notes = '' } = req.body;
    if (!month || !/^\d{4}-\d{2}$/.test(String(month))) {
      return res.status(400).json({ message: 'Valid salary month (YYYY-MM) is required.' });
    }
    const amtNum = Number(amount);
    if (amount === '' || amount === undefined || !Number.isFinite(amtNum) || amtNum <= 0) {
      return res.status(400).json({ message: 'Payment amount must be greater than 0.' });
    }

    const payDateObj = paymentDate ? new Date(paymentDate) : new Date();
    const payDateStr = payDateObj.toISOString().split('T')[0];

    // Prevent accidental duplicate identical payment submission
    const duplicate = (staff.salaryPayments || []).find(
      (p) =>
        p.month === month &&
        Number(p.amount) === amtNum &&
        p.paymentMethod === paymentMethod &&
        new Date(p.paymentDate).toISOString().split('T')[0] === payDateStr &&
        String(p.notes || '').trim() === String(notes || '').trim()
    );
    if (duplicate) {
      return res.status(409).json({
        message: 'A matching salary payment entry for this date, month, and amount already exists.',
      });
    }

    staff.salaryPayments.push({
      month,
      amount: amtNum,
      paymentDate: payDateObj,
      paymentMethod,
      notes: String(notes || '').trim(),
      recordedBy: req.user._id,
      recordedByName: req.user.name,
    });
    await staff.save();
    res.status(201).json(staff);
  } catch (err) {
    next(err);
  }
});

router.delete('/staff/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findByIdAndDelete(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });
    res.json({ message: 'Staff member removed' });
  } catch (err) {
    next(err);
  }
});

// ADMIN/STAFF: Toggle On Duty / Off Duty (updates immediately + logs attendance)
router.patch('/staff/:id/duty', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const nextDuty = req.body.isOnDuty !== undefined ? Boolean(req.body.isOnDuty) : !staff.isOnDuty;
    staff.isOnDuty = nextDuty;

    const todayKey = toIST(new Date()).toISOString().split('T')[0];
    const attStatus = nextDuty ? 'Present' : 'Off Duty';
    const existingIdx = (staff.attendanceHistory || []).findIndex((a) => a.date === todayKey);
    const entry = {
      date: todayKey,
      status: attStatus,
      note: req.body.note || `Marked ${attStatus}`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      updatedAt: new Date(),
    };
    if (existingIdx >= 0) staff.attendanceHistory[existingIdx] = entry;
    else staff.attendanceHistory.push(entry);

    await staff.save();
    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Enable / Disable staff account WITHOUT deleting attendance or leave history
router.patch('/staff/:id/toggle-active', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const nextActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !staff.isActive;
    staff.isActive = nextActive;
    if (!nextActive) staff.isOnDuty = false;
    await staff.save();

    if (staff.user) {
      await User.findByIdAndUpdate(staff.user, {
        isActive: nextActive,
        ...(!nextActive ? { $inc: { tokenVersion: 1 } } : {}),
      });
    }

    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.json({
      message: `Staff account ${nextActive ? 'enabled' : 'disabled'}. Attendance and leave history preserved.`,
      staff,
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Assign weekly rest day
router.patch('/staff/:id/rest-day', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { weeklyRestDay } = req.body;
    const VALID = ['None', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    if (!VALID.includes(weeklyRestDay)) {
      return res.status(400).json({ message: 'Invalid weekly rest day' });
    }
    const staff = await Staff.findByIdAndUpdate(
      req.params.id,
      { weeklyRestDay },
      { new: true }
    );
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });
    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

// ADMIN/STAFF: Add staff leave request
router.post('/staff/:id/leaves', protect, authorize('admin', 'staff'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const { startDate, endDate, reason, status } = req.body;
    if (!startDate || !endDate || !String(reason || '').trim()) {
      return res.status(400).json({ message: 'Start date, end date, and reason are required.' });
    }
    if (endDate < startDate) {
      return res.status(400).json({ message: 'End date cannot be before start date.' });
    }

    const leaveStatus = req.user.role === 'admin' && ['Pending', 'Approved', 'Rejected'].includes(status) ? status : 'Pending';
    staff.leaves.push({
      startDate,
      endDate,
      reason: String(reason).trim(),
      status: leaveStatus,
      ...(leaveStatus !== 'Pending'
        ? { reviewedBy: req.user._id, reviewedByName: req.user.name, reviewedAt: new Date() }
        : {}),
    });

    const todayKey = toIST(new Date()).toISOString().split('T')[0];
    if (leaveStatus === 'Approved' && startDate <= todayKey && endDate >= todayKey) {
      staff.isOnDuty = false;
      staff.attendanceHistory.push({
        date: todayKey,
        status: 'On Leave',
        note: `Approved leave: ${String(reason).trim()}`,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: new Date(),
      });
    }

    await staff.save();
    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.status(201).json(staff);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Approve or Reject staff leave request
router.patch('/staff/:id/leaves/:leaveId', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const leave = staff.leaves.id(req.params.leaveId);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });

    const { status, adminNote = '' } = req.body;
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({ message: 'Invalid leave status' });
    }

    leave.status = status;
    leave.adminNote = String(adminNote || '').trim();
    leave.reviewedBy = req.user._id;
    leave.reviewedByName = req.user.name;
    leave.reviewedAt = new Date();

    const todayKey = toIST(new Date()).toISOString().split('T')[0];
    if (status === 'Approved' && leave.startDate <= todayKey && leave.endDate >= todayKey) {
      staff.isOnDuty = false;
      staff.attendanceHistory.push({
        date: todayKey,
        status: 'On Leave',
        note: `Leave approved: ${leave.reason}`,
        updatedBy: req.user._id,
        updatedByName: req.user.name,
        updatedAt: new Date(),
      });
    }

    await staff.save();
    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.json(staff);
  } catch (err) {
    next(err);
  }
});

// ADMIN: Record staff attendance entry
router.post('/staff/:id/attendance', protect, authorize('admin'), async (req, res, next) => {
  try {
    const staff = await Staff.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found' });

    const { date, status, note = '' } = req.body;
    if (!date || !['Present', 'Absent', 'On Leave', 'Off Duty', 'Weekly Rest'].includes(status)) {
      return res.status(400).json({ message: 'Valid date and attendance status are required.' });
    }

    const idx = (staff.attendanceHistory || []).findIndex((a) => a.date === date);
    const entry = {
      date,
      status,
      note: String(note || '').trim(),
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      updatedAt: new Date(),
    };
    if (idx >= 0) staff.attendanceHistory[idx] = entry;
    else staff.attendanceHistory.push(entry);

    const todayKey = toIST(new Date()).toISOString().split('T')[0];
    if (date === todayKey) {
      staff.isOnDuty = status === 'Present';
    }

    await staff.save();
    const io = req.app.get('io');
    if (io) io.to('role:admin').emit('staff:updated', staff);
    res.json(staff);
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

// ADMIN: Permanently delete customer account (anonymizes orders/bookings, preserves payments & audit)
const handlePermanentDeleteUser = async (req, res, next) => {
  try {
    const result = await permanentlyDeleteCustomerAccount(req.params.id, {
      deletedBy: 'admin',
      actorName: req.user.name,
    });
    res.json({ message: 'Customer account permanently deleted and historical records anonymized.', ...result });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    next(err);
  }
};

router.delete('/users/:id', protect, authorize('admin'), handlePermanentDeleteUser);
router.delete('/customers/:id', protect, authorize('admin'), handlePermanentDeleteUser);

// ADMIN ONLY: Update UPI QR Payment Settings
router.post('/payment-settings/qr', protect, authorize('admin'), upload.single('qrCode'), async (req, res, next) => {
  try {
    let settings = await RestaurantSettings.findOne();
    if (!settings) settings = new RestaurantSettings();

    const current = settings.upiPayment || {};
    let qrCodeUrl = current.qrCodeUrl || '';

    if (req.body.removeQr === 'true' || req.body.removeQr === true) {
      qrCodeUrl = '';
    }
    if (req.file) {
      qrCodeUrl = await uploadImage(req.file.path, req.file.mimetype);
    }

    settings.upiPayment = {
      qrCodeUrl,
      upiId: req.body.upiId !== undefined ? String(req.body.upiId).trim() : current.upiId || '',
      merchantName: req.body.merchantName !== undefined ? String(req.body.merchantName).trim() : current.merchantName || 'Chilli Express',
      instructions:
        req.body.instructions !== undefined
          ? String(req.body.instructions).trim()
          : current.instructions || 'Scan the UPI QR code, complete payment, and upload your payment screenshot.',
      isEnabled:
        req.body.isEnabled !== undefined
          ? req.body.isEnabled === 'true' || req.body.isEnabled === true
          : current.isEnabled ?? true,
      updatedAt: new Date(),
      updatedBy: req.user._id,
      updatedByName: req.user.name,
    };

    await settings.save();
    res.json({ message: 'UPI QR Payment Settings updated successfully.', upiPayment: settings.upiPayment, settings });
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: List all QR / UPI Payment submissions & dashboard stats
router.get('/qr-payments', protect, authorize('admin'), async (req, res, next) => {
  try {
    const [orders, settings] = await Promise.all([
      Order.find({ paymentMethod: { $in: ['QR', 'UPI'] }, isDraft: { $ne: true } }).sort({ createdAt: -1 }),
      RestaurantSettings.findOne(),
    ]);

    let pendingCount = 0;
    let verifiedCount = 0;
    let rejectedCount = 0;
    let totalAmount = 0;
    let verifiedAmount = 0;

    orders.forEach((o) => {
      totalAmount += Number(o.totalAmount || 0);
      if (o.paymentStatus === 'Paid' || o.paymentVerification?.status === 'Verified') {
        verifiedCount += 1;
        verifiedAmount += Number(o.totalAmount || 0);
      } else if (o.paymentStatus === 'Rejected' || o.paymentVerification?.status === 'Rejected') {
        rejectedCount += 1;
      } else {
        pendingCount += 1;
      }
    });

    res.json({
      orders,
      restaurantUpiId: settings?.upiPayment?.upiId || '',
      stats: {
        pendingCount,
        verifiedCount,
        rejectedCount,
        totalAmount,
        verifiedAmount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Verify a QR / UPI payment after confirming actual bank/UPI receipt
router.post('/qr-payments/:orderId/verify', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { confirmedActualTransaction, verificationNotes = '' } = req.body;
    if (!confirmedActualTransaction) {
      return res.status(400).json({
        message: 'Please confirm that you have verified the actual transaction in the restaurant bank/UPI account.',
      });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['QR', 'UPI'].includes(order.paymentMethod)) {
      return res.status(400).json({ message: 'This order is not a UPI/QR payment order.' });
    }
    if (order.paymentStatus === 'Paid' || order.paymentVerification?.status === 'Verified') {
      return res.status(409).json({ message: 'This payment has already been verified.' });
    }

    const now = new Date();
    order.paymentStatus = 'Paid';
    order.paymentVerification = order.paymentVerification || { history: [] };
    order.paymentVerification.status = 'Verified';
    order.paymentVerification.verifiedBy = req.user._id;
    order.paymentVerification.verifiedByName = req.user.name;
    order.paymentVerification.verifiedAt = now;
    order.paymentVerification.rejectionReason = '';
    order.paymentVerification.history.push({
      action: 'Verified',
      by: req.user._id,
      byName: req.user.name,
      reason: 'Actual bank/UPI transaction confirmed by admin',
      at: now,
    });
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        status: 'Verified',
        verifiedBy: req.user._id,
        verifiedByName: req.user.name,
        verifiedAt: now,
        rejectionReason: '',
        ...(verificationNotes ? { verificationNotes: String(verificationNotes).trim() } : {}),
        $push: {
          verificationHistory: {
            action: 'Verified',
            adminId: req.user._id,
            adminName: req.user.name,
            note: verificationNotes ? String(verificationNotes).trim() : 'Payment verified against bank/UPI account',
            at: now,
          },
        },
      }
    );

    await Notification.create({
      user: order.user,
      targetRole: 'customer',
      title: `Payment Verified: ${order.orderNumber}`,
      message: `Your UPI QR payment of ₹${order.totalAmount} has been verified!`,
      type: 'payment',
      link: '/my-orders',
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${order.user}`).emit('order:updated', order);
      io.to('role:admin').emit('order:updated', order);
    }

    sendPaymentStatusEmail({ order, status: 'Paid' }).catch(() => {});

    res.json({ message: 'Payment verified and marked as Paid.', order });
  } catch (err) {
    next(err);
  }
});

// ADMIN ONLY: Reject a QR / UPI payment with reason
router.post('/qr-payments/:orderId/reject', protect, authorize('admin'), async (req, res, next) => {
  try {
    const reason = String(req.body.reason || '').trim();
    if (!reason) {
      return res.status(400).json({ message: 'Rejection reason is required.' });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (!['QR', 'UPI'].includes(order.paymentMethod)) {
      return res.status(400).json({ message: 'This order is not a UPI/QR payment order.' });
    }
    if (order.paymentStatus === 'Paid' || order.paymentVerification?.status === 'Verified') {
      return res.status(409).json({ message: 'Verified payments cannot be rejected.' });
    }

    const now = new Date();
    order.paymentStatus = 'Rejected';
    order.paymentVerification = order.paymentVerification || { history: [] };
    order.paymentVerification.status = 'Rejected';
    order.paymentVerification.verifiedBy = req.user._id;
    order.paymentVerification.verifiedByName = req.user.name;
    order.paymentVerification.verifiedAt = now;
    order.paymentVerification.rejectionReason = reason;
    order.paymentVerification.history.push({
      action: 'Rejected',
      by: req.user._id,
      byName: req.user.name,
      reason,
      at: now,
    });
    await order.save();

    await Payment.findOneAndUpdate(
      { order: order._id },
      {
        status: 'Rejected',
        verifiedBy: req.user._id,
        verifiedByName: req.user.name,
        verifiedAt: now,
        rejectionReason: reason,
        $push: {
          verificationHistory: {
            action: 'Rejected',
            adminId: req.user._id,
            adminName: req.user.name,
            note: reason,
            at: now,
          },
        },
      }
    );

    await Notification.create({
      user: order.user,
      targetRole: 'customer',
      title: `Payment Rejected: ${order.orderNumber}`,
      message: `Your UPI QR payment was rejected: ${reason}. Please submit corrected payment details in My Orders.`,
      type: 'payment',
      link: '/my-orders',
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${order.user}`).emit('order:updated', order);
      io.to('role:admin').emit('order:updated', order);
    }

    sendPaymentStatusEmail({ order, status: 'Rejected', reason }).catch(() => {});

    res.json({ message: 'Payment rejected and customer notified.', order });
  } catch (err) {
    next(err);
  }
});

// ADMIN: Block & Unblock Customers (Preserves all orders & history)
router.patch('/customers/:id/block', protect, authorize('admin'), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'Customer not found' });
    if (target.role === 'admin' || target.isPrimaryOwner) {
      return res.status(403).json({ message: 'Admin accounts cannot be blocked.' });
    }
    const reason = String(req.body.reason || 'Blocked by Admin').trim();
    target.isBlocked = true;
    target.blockedAt = new Date();
    target.blockReason = reason;
    target.blockedBy = req.user._id;
    target.blockedByName = req.user.name;
    target.blockHistory = target.blockHistory || [];
    target.blockHistory.push({
      action: 'Blocked',
      reason,
      by: req.user._id,
      byName: req.user.name,
      at: new Date(),
    });
    await target.save();
    res.json({ message: `${target.name} has been blocked.`, customer: target });
  } catch (err) {
    next(err);
  }
});

router.patch('/customers/:id/unblock', protect, authorize('admin'), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'Customer not found' });
    const reason = String(req.body.reason || 'Unblocked by Admin').trim();
    target.isBlocked = false;
    target.blockHistory = target.blockHistory || [];
    target.blockHistory.push({
      action: 'Unblocked',
      reason,
      by: req.user._id,
      byName: req.user.name,
      at: new Date(),
    });
    await target.save();
    res.json({ message: `${target.name} has been unblocked.`, customer: target });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
