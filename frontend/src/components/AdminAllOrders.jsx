import { useMemo, useState } from 'react';
import {
  Search,
  Calendar,
  ArrowUpDown,
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDateTime, getISTDateKey } from '../utils/dateTime';

const PERIOD_OPTIONS = [
  { id: 'all', label: 'All Orders' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last7', label: 'Last 7 Days' },
  { id: 'thisWeek', label: 'This Week' },
  { id: 'lastWeek', label: 'Last Week' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'lastMonth', label: 'Last Month' },
  { id: 'monthYear', label: 'Select Year & Month' },
  { id: 'custom', label: 'Custom Date Range' },
];

const MONTHS = [
  { id: 'all', label: 'All Months' },
  { id: '01', label: 'January' },
  { id: '02', label: 'February' },
  { id: '03', label: 'March' },
  { id: '04', label: 'April' },
  { id: '05', label: 'May' },
  { id: '06', label: 'June' },
  { id: '07', label: 'July' },
  { id: '08', label: 'August' },
  { id: '09', label: 'September' },
  { id: '10', label: 'October' },
  { id: '11', label: 'November' },
  { id: '12', label: 'December' },
];

const SORT_OPTIONS = [
  { id: 'newest', label: 'Newest First' },
  { id: 'oldest', label: 'Oldest First' },
  { id: 'highest', label: 'Highest Amount' },
  { id: 'lowest', label: 'Lowest Amount' },
];

const ORDER_STATUSES = [
  'Order Placed',
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Completed',
  'Cancelled',
];

const shiftISTDateKey = (baseKey, daysDelta) => {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysDelta));
  return dt.toISOString().split('T')[0];
};

const getISTWeekday = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
};

const paymentStatusBadge = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'Pending Verification':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'Rejected':
    case 'Failed':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'Refunded':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
    default:
      return 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30';
  }
};

const orderStatusBadge = (status) => {
  if (['Delivered', 'Completed'].includes(status)) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  }
  if (status === 'Cancelled') {
    return 'bg-red-500/15 text-red-700 dark:text-red-300';
  }
  if (['Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery'].includes(status)) {
    return 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
  }
  return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
};

export default function AdminAllOrders({ orders = [], onRefresh }) {
  const { addToast } = useSocket();
  const [period, setPeriod] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const todayIST = getISTDateKey(new Date());
  const currentYear = todayIST.slice(0, 4);
  const currentMonth = todayIST.slice(5, 7);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [updatingId, setUpdatingId] = useState(null);

  const availableYears = useMemo(() => {
    const yrs = new Set([currentYear, '2026', '2025', '2024']);
    for (const o of orders) {
      const k = getISTDateKey(o.createdAt);
      if (k) yrs.add(k.slice(0, 4));
    }
    return Array.from(yrs).sort((a, b) => Number(b) - Number(a));
  }, [orders, currentYear]);

  const filteredOrders = useMemo(() => {
    const nowKey = getISTDateKey(new Date());
    const yesterdayKey = shiftISTDateKey(nowKey, -1);
    const last7Start = shiftISTDateKey(nowKey, -6);

    const weekday = getISTWeekday(nowKey); // 0=Sun..6=Sat
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const thisWeekStart = shiftISTDateKey(nowKey, mondayOffset);
    const lastWeekStart = shiftISTDateKey(thisWeekStart, -7);
    const lastWeekEnd = shiftISTDateKey(thisWeekStart, -1);

    const [curY, curM] = nowKey.split('-').map(Number);
    const thisMonthPrefix = `${curY}-${String(curM).padStart(2, '0')}`;
    const lastMonthDate = new Date(Date.UTC(curY, curM - 2, 1));
    const lastMonthPrefix = `${lastMonthDate.getUTCFullYear()}-${String(
      lastMonthDate.getUTCMonth() + 1
    ).padStart(2, '0')}`;

    const q = search.trim().toLowerCase();

    let list = orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;

      if (q) {
        const match =
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.customerPhone || '').toLowerCase().includes(q) ||
          (o.customerEmail || '').toLowerCase().includes(q) ||
          (o.user?.customerId || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      const key = getISTDateKey(o.createdAt);
      if (!key && period !== 'all') return false;

      switch (period) {
        case 'today':
          return key === nowKey;
        case 'yesterday':
          return key === yesterdayKey;
        case 'last7':
          return key >= last7Start && key <= nowKey;
        case 'thisWeek':
          return key >= thisWeekStart && key <= nowKey;
        case 'lastWeek':
          return key >= lastWeekStart && key <= lastWeekEnd;
        case 'thisMonth':
          return key.startsWith(thisMonthPrefix);
        case 'lastMonth':
          return key.startsWith(lastMonthPrefix);
        case 'monthYear': {
          if (selectedYear !== 'all' && !key.startsWith(`${selectedYear}-`)) return false;
          if (selectedMonth !== 'all' && key.slice(5, 7) !== selectedMonth) return false;
          return true;
        }
        case 'custom': {
          if (customStart && key < customStart) return false;
          if (customEnd && key > customEnd) return false;
          return true;
        }
        default:
          return true;
      }
    });

    list = [...list];
    if (sortBy === 'oldest') {
      list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sortBy === 'highest') {
      list.sort((a, b) => Number(b.totalAmount || 0) - Number(a.totalAmount || 0));
    } else if (sortBy === 'lowest') {
      list.sort((a, b) => Number(a.totalAmount || 0) - Number(b.totalAmount || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    return list;
  }, [orders, period, selectedYear, selectedMonth, customStart, customEnd, sortBy, search, statusFilter]);

  const summary = useMemo(() => {
    const total = filteredOrders.length;
    const nonCancelled = filteredOrders.filter((o) => o.status !== 'Cancelled');
    const totalValue = nonCancelled.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const collected = nonCancelled
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const pending = filteredOrders.filter((o) =>
      ['Order Placed', 'Pending', 'Placed'].includes(o.status)
    ).length;
    const delivered = filteredOrders.filter((o) => ['Delivered', 'Completed'].includes(o.status)).length;
    const cancelled = filteredOrders.filter((o) => o.status === 'Cancelled').length;
    return { total, totalValue, collected, pending, delivered, cancelled };
  }, [filteredOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      addToast('Order Updated', `Status changed to ${nextStatus}`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update order status', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <ShoppingBag className="w-3.5 h-3.5" /> Complete Order Ledger
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">All Orders (IST • Asia/Kolkata)</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Daily, weekly, monthly &amp; custom date filters with real-time order and payment breakdown
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRefresh && onRefresh()}
          className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Summary KPIs for selected period */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400">Filtered Orders</p>
          <p className="text-2xl font-extrabold text-[#2D1B14] dark:text-white mt-0.5">{summary.total}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1">
            <IndianRupee className="w-3 h-3 text-red-600" /> Collected Revenue
          </p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-0.5">
            ₹{summary.collected.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-500" /> Pending
          </p>
          <p className="text-2xl font-extrabold text-amber-600 mt-0.5">{summary.pending}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Delivered
          </p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-0.5">{summary.delivered}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1">
            <XCircle className="w-3 h-3 text-red-600" /> Cancelled
          </p>
          <p className="text-2xl font-extrabold text-red-600 mt-0.5">{summary.cancelled}</p>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, customer name, phone, or customer ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Calendar className="w-4 h-4 text-[#FACC15] shrink-0" />
              <select
                aria-label="Date Period Filter"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
              >
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-bold">
              <ArrowUpDown className="w-4 h-4 text-[#FACC15] shrink-0" />
              <select
                aria-label="Sort Orders"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
              >
                {SORT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Order Status Filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
            >
              <option value="All">All Statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Period Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                period === p.id
                  ? 'bg-[#B91C1C] text-[#FACC15] shadow'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300 hover:border-red-500'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Year / Month Selectors */}
        {period === 'monthYear' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EAD8C8] dark:border-zinc-800 text-xs">
            <label className="font-bold flex items-center gap-2">
              Year:
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
              >
                <option value="all">All Years</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="font-bold flex items-center gap-2">
              Month:
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
              >
                {MONTHS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Custom Date Range */}
        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EAD8C8] dark:border-zinc-800 text-xs">
            <label className="font-bold flex items-center gap-2">
              Start Date:
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="admin-date px-3 py-2 rounded-xl border text-xs font-bold"
              />
            </label>
            <label className="font-bold flex items-center gap-2">
              End Date:
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="admin-date px-3 py-2 rounded-xl border text-xs font-bold"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setCustomStart('');
                setCustomEnd('');
                setPeriod('all');
              }}
              className="px-3 py-2 rounded-xl bg-zinc-200 dark:bg-zinc-800 font-bold hover:text-red-500"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Orders List / Table */}
      {filteredOrders.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-[#6B4F43] dark:text-zinc-400">
          No orders match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((o) => (
            <div
              key={o._id}
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-base text-red-600">{o.orderNumber}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${orderStatusBadge(o.status)}`}>
                      {o.status}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${paymentStatusBadge(o.paymentStatus)}`}>
                      {o.paymentMethod} • {o.paymentStatus}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] text-[10px] font-bold">
                      {o.orderType}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#2D1B14] dark:text-white">
                    {o.customerName} • <span className="font-mono">{o.customerPhone}</span>
                    {o.user?.customerId && (
                      <span className="ml-2 font-mono text-[11px] text-amber-600 dark:text-[#FACC15]">
                        [{o.user.customerId}]
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400">
                    {formatISTDateTime(o.createdAt)} IST
                    {o.couponCode ? ` • Coupon: ${o.couponCode} (${o.couponStatus || 'Applied'})` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Change status for ${o.orderNumber}`}
                    disabled={updatingId === o._id}
                    value={o.status}
                    onChange={(e) => handleStatusChange(o._id, e.target.value)}
                    className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#EAD8C8]/70 dark:border-zinc-800 text-xs">
                <div>
                  <span className="text-zinc-500 block text-[10px] font-bold uppercase">Subtotal</span>
                  <span className="font-extrabold">₹{Number(o.subtotal || 0).toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px] font-bold uppercase">Discount</span>
                  <span className="font-extrabold text-emerald-600">
                    -₹{Number(o.discountAmount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px] font-bold uppercase">Delivery Charge</span>
                  <span className="font-extrabold">₹{Number(o.deliveryCharge || 0).toLocaleString('en-IN')}</span>
                </div>
                <div>
                  <span className="text-zinc-500 block text-[10px] font-bold uppercase">Final Amount</span>
                  <span className="font-extrabold text-red-600 text-sm">
                    ₹{Number(o.totalAmount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
