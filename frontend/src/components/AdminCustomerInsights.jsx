import { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Search,
  Calendar,
  ShoppingBag,
  TrendingUp,
  Gift,
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  Trash2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import api from '../api/axios';
import { formatISTDate, formatISTDateTime } from '../utils/dateTime';

export default function AdminCustomerInsights({ onIssueCouponForCustomer }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all'); // all | ordered | never | active-30d | inactive
  const [regFrom, setRegFrom] = useState('');
  const [regTo, setRegTo] = useState('');

  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteCustomer = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/customers/${deleteTarget._id}`);
      setDeleteTarget(null);
      if (selectedCustomerId === deleteTarget._id) {
        setSelectedCustomerId(null);
        setProfileData(null);
      }
      await loadCustomers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete customer account.');
    } finally {
      setDeleting(false);
    }
  };

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/customers');
      setCustomers(Array.isArray(data) ? data : []);
    } catch {
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomerAnalytics = async (custId, year = selectedYear, month = selectedMonth) => {
    setSelectedCustomerId(custId);
    setProfileLoading(true);
    try {
      const { data } = await api.get(`/admin/customers/${custId}/analytics?year=${year}&month=${month}`);
      setProfileData(data);
    } catch {
      setProfileData(null);
    } finally {
      setProfileLoading(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nowMs = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    return customers.filter((c) => {
      if (q) {
        const match =
          (c.customerId || '').toLowerCase().includes(q) ||
          (c.name || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      if (regFrom) {
        const regTime = new Date(c.createdAt).getTime();
        const fromTime = new Date(regFrom).setHours(0, 0, 0, 0);
        if (regTime < fromTime) return false;
      }
      if (regTo) {
        const regTime = new Date(c.createdAt).getTime();
        const toTime = new Date(regTo).setHours(23, 59, 59, 999);
        if (regTime > toTime) return false;
      }

      if (orderStatusFilter === 'ordered' && (c.totalOrders || 0) === 0) return false;
      if (orderStatusFilter === 'never' && (c.totalOrders || 0) > 0) return false;
      if (orderStatusFilter === 'active-30d') {
        if (!c.lastOrderDate || nowMs - new Date(c.lastOrderDate).getTime() > thirtyDaysMs) return false;
      }
      if (orderStatusFilter === 'inactive') {
        if (c.lastOrderDate && nowMs - new Date(c.lastOrderDate).getTime() <= thirtyDaysMs) return false;
      }

      return true;
    });
  }, [customers, search, orderStatusFilter, regFrom, regTo]);

  const summary = useMemo(() => {
    const total = customers.length;
    const orderedCount = customers.filter((c) => (c.totalOrders || 0) > 0).length;
    const totalSpent = customers.reduce((s, c) => s + Number(c.totalAmountSpent || 0), 0);
    return { total, orderedCount, neverOrdered: total - orderedCount, totalSpent };
  }, [customers]);

  const MONTH_OPTIONS = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  const currentYear = new Date().getFullYear();
  const YEAR_OPTIONS = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <Users className="w-3.5 h-3.5" /> Customer Insights &amp; Loyalty
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Customer Order History &amp; Analytics</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Track registered customers, verified spend, order frequency, and monthly/yearly trends from live MongoDB records
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/20">
            <div className="text-[11px] text-amber-200 font-bold">Customers</div>
            <div className="text-lg font-extrabold">{summary.total}</div>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/20">
            <div className="text-[11px] text-amber-200 font-bold">Ordered</div>
            <div className="text-lg font-extrabold text-[#FACC15]">{summary.orderedCount}</div>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-white/10 border border-white/20">
            <div className="text-[11px] text-amber-200 font-bold">Verified Spend</div>
            <div className="text-lg font-extrabold">₹{summary.totalSpent.toLocaleString('en-IN')}</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Customer ID (CE-CUST-...), name, email, or phone..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 outline-none"
          />
        </div>

        <select
          value={orderStatusFilter}
          onChange={(e) => setOrderStatusFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold outline-none"
        >
          <option value="all">All Customers</option>
          <option value="ordered">Has Ordered</option>
          <option value="never">Never Ordered</option>
          <option value="active-30d">Active (Last 30 Days)</option>
          <option value="inactive">Inactive (No order in 30d)</option>
        </select>

        <div>
          <input
            type="date"
            value={regFrom}
            onChange={(e) => setRegFrom(e.target.value)}
            title="Registered From"
            className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 outline-none"
          />
        </div>
        <div>
          <input
            type="date"
            value={regTo}
            onChange={(e) => setRegTo(e.target.value)}
            title="Registered To"
            className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 outline-none"
          />
        </div>
      </div>

      {/* Customer List */}
      {loading ? (
        <div className="p-10 text-center text-sm text-zinc-500">Loading customer insights...</div>
      ) : filteredCustomers.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No customers match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((c) => (
            <div
              key={c._id}
              className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs hover:border-red-400 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] font-mono text-xs font-extrabold">
                    {c.customerId || 'PENDING-ID'}
                  </span>
                  <h3 className="font-extrabold text-base text-[#2D1B14] dark:text-white">{c.name}</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold">
                    {c.membershipTier || 'Silver'}
                  </span>
                </div>
                <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                  {c.email} {c.phone ? `• ${c.phone}` : ''} • Registered: {formatISTDate(c.createdAt)}
                </p>
                {c.topItems?.length > 0 && (
                  <p className="text-[11px] text-[#6B4F43] dark:text-zinc-300">
                    <strong>Top Items:</strong> {c.topItems.map((it) => `${it.name} (${it.qty}×)`).join(', ')}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs shrink-0">
                <div className="p-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 text-center">
                  <div className="text-[10px] text-zinc-500 font-bold">Total Orders</div>
                  <div className="font-extrabold text-sm">{c.totalOrders}</div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-center">
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">Paid Orders</div>
                  <div className="font-extrabold text-sm text-emerald-700 dark:text-emerald-300">{c.completedPaidOrders}</div>
                </div>
                <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/30 text-center">
                  <div className="text-[10px] text-red-700 dark:text-red-300 font-bold">Cancelled</div>
                  <div className="font-extrabold text-sm text-red-700 dark:text-red-300">{c.cancelledOrders}</div>
                </div>
                <div className="p-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 text-center">
                  <div className="text-[10px] text-zinc-500 font-bold">Total Spent</div>
                  <div className="font-extrabold text-sm text-red-600">₹{c.totalAmountSpent}</div>
                </div>
                <div className="p-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 text-center">
                  <div className="text-[10px] text-zinc-500 font-bold">Avg Order</div>
                  <div className="font-extrabold text-sm">₹{c.averageOrderValue}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="text-[11px] text-zinc-500 mr-1">
                  Last Order: <strong>{c.lastOrderDate ? formatISTDate(c.lastOrderDate) : 'Never'}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => loadCustomerAnalytics(c._id, selectedYear, selectedMonth)}
                  className="px-3.5 py-2 rounded-xl bg-[#2D1B14] hover:bg-red-700 text-white text-xs font-extrabold transition-colors"
                >
                  View Analytics
                </button>
                {onIssueCouponForCustomer && (
                  <button
                    type="button"
                    onClick={() => onIssueCouponForCustomer(c)}
                    className="px-3 py-2 rounded-xl bg-[#FACC15] hover:bg-amber-400 text-[#2D1B14] text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" /> Coupon
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(c)}
                  className="px-3 py-2 rounded-xl border border-red-500/40 text-red-600 hover:bg-red-600 hover:text-white text-xs font-extrabold inline-flex items-center gap-1 transition-colors"
                  title="Permanently Delete Customer Account"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Account
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Customer Profile & Monthly/Yearly Analytics Modal */}
      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-3xl bg-[#FFF8F0] dark:bg-[#1A110E] border-2 border-[#FACC15]/50 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="p-5 bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FACC15] text-[#2D1B14] font-mono text-xs font-extrabold">
                    {profileData?.customer?.customerId || '...'}
                  </span>
                  <h3 className="text-xl font-extrabold">{profileData?.customer?.name || 'Customer Analytics'}</h3>
                </div>
                <p className="text-xs text-amber-100 mt-0.5">
                  {profileData?.customer?.email} {profileData?.customer?.phone ? `• ${profileData.customer.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCustomerId(null);
                  setProfileData(null);
                }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {profileLoading || !profileData ? (
                <div className="py-12 text-center text-sm text-zinc-500">Loading monthly and yearly analytics...</div>
              ) : (
                <>
                  {/* Year & Month Selector */}
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#2D1B14] dark:text-white">
                      <Calendar className="w-4 h-4 text-red-600" /> Select Period:
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedYear}
                        onChange={(e) => {
                          const y = Number(e.target.value);
                          setSelectedYear(y);
                          loadCustomerAnalytics(selectedCustomerId, y, selectedMonth);
                        }}
                        className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold"
                      >
                        {YEAR_OPTIONS.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                      <select
                        value={selectedMonth}
                        onChange={(e) => {
                          const m = Number(e.target.value);
                          setSelectedMonth(m);
                          loadCustomerAnalytics(selectedCustomerId, selectedYear, m);
                        }}
                        className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold"
                      >
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      {onIssueCouponForCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            const cust = profileData.customer;
                            setSelectedCustomerId(null);
                            onIssueCouponForCustomer(cust);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#FACC15] hover:bg-amber-400 text-[#2D1B14] text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Gift className="w-3.5 h-3.5" /> Issue Personal Coupon
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Monthly & Yearly KPI Cards */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                      <p className="text-xs font-bold text-zinc-500">
                        {MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label} {selectedYear} Orders
                      </p>
                      <p className="text-2xl font-extrabold mt-1">{profileData.monthlyStats.totalOrders}</p>
                      <p className="text-[11px] text-emerald-600 font-bold mt-0.5">
                        {profileData.monthlyStats.completedPaidOrders} Paid • {profileData.monthlyStats.cancelledOrders} Cancelled
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                      <p className="text-xs font-bold text-zinc-500">Monthly Amount Spent (Paid)</p>
                      <p className="text-2xl font-extrabold text-red-600 mt-1">
                        ₹{profileData.monthlyStats.amountSpent.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                      <p className="text-xs font-bold text-zinc-500">{selectedYear} Total Orders</p>
                      <p className="text-2xl font-extrabold mt-1">{profileData.yearlyStats.totalOrders}</p>
                      <p className="text-[11px] text-emerald-600 font-bold mt-0.5">
                        {profileData.yearlyStats.completedPaidOrders} Paid • {profileData.yearlyStats.cancelledOrders} Cancelled
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                      <p className="text-xs font-bold text-zinc-500">{selectedYear} Amount Spent (Paid)</p>
                      <p className="text-2xl font-extrabold text-red-600 mt-1">
                        ₹{profileData.yearlyStats.amountSpent.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  {/* Monthly Order Activity Chart */}
                  <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
                    <h4 className="font-extrabold text-sm mb-4 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-red-600" /> {selectedYear} Monthly Order Activity (Paid Spend ₹)
                    </h4>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={profileData.yearlyStats.monthlyChart}>
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="month" fontSize={11} />
                          <YAxis fontSize={11} />
                          <Tooltip />
                          <Bar dataKey="amountSpent" name="Paid Spend (₹)" fill="#B91C1C" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Order Frequency, Last Order, Top Items */}
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 text-xs">
                      <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-red-600" /> Order Frequency
                      </h4>
                      <p>
                        <strong>Orders / Month:</strong> {profileData.orderFrequency.ordersPerMonth}
                      </p>
                      <p>
                        <strong>Avg Days Between Orders:</strong>{' '}
                        {profileData.orderFrequency.avgDaysBetweenOrders !== null
                          ? `${profileData.orderFrequency.avgDaysBetweenOrders} days`
                          : 'N/A'}
                      </p>
                      <p>
                        <strong>Lifetime Avg Order Value:</strong> ₹{profileData.overall.averageOrderValue}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 text-xs">
                      <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                        <ShoppingBag className="w-4 h-4 text-red-600" /> Last Order Details
                      </h4>
                      {profileData.lastOrder ? (
                        <>
                          <p>
                            <strong>{profileData.lastOrder.orderNumber}</strong> • ₹{profileData.lastOrder.totalAmount}
                          </p>
                          <p>
                            {profileData.lastOrder.status} • {profileData.lastOrder.paymentStatus}
                          </p>
                          <p className="text-zinc-500">{formatISTDateTime(profileData.lastOrder.createdAt)}</p>
                        </>
                      ) : (
                        <p className="text-zinc-500">No orders placed yet.</p>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 text-xs">
                      <h4 className="font-extrabold text-sm flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-amber-500" /> Favorite Items
                      </h4>
                      {profileData.topItems.length === 0 ? (
                        <p className="text-zinc-500">No item history yet.</p>
                      ) : (
                        profileData.topItems.slice(0, 4).map((it) => (
                          <div key={it.name} className="flex justify-between">
                            <span className="truncate">{it.name}</span>
                            <span className="font-bold">{it.qty}×</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Year-wise History & Selected Month Orders */}
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
                      <h4 className="font-extrabold text-sm">Year-Wise Order History</h4>
                      {profileData.yearWiseHistory.length === 0 ? (
                        <p className="text-xs text-zinc-500">No orders yet.</p>
                      ) : (
                        <div className="space-y-2 text-xs">
                          {profileData.yearWiseHistory.map((y) => (
                            <div
                              key={y.year}
                              className="p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 flex items-center justify-between"
                            >
                              <span className="font-extrabold">{y.year}</span>
                              <span>
                                {y.totalOrders} placed • {y.paidOrders} paid • {y.cancelledOrders} cancelled
                              </span>
                              <span className="font-extrabold text-red-600">₹{y.amountSpent.toLocaleString('en-IN')}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
                      <h4 className="font-extrabold text-sm">
                        {MONTH_OPTIONS.find((m) => m.value === selectedMonth)?.label} {selectedYear} Order History
                      </h4>
                      {profileData.monthlyStats.orders.length === 0 ? (
                        <p className="text-xs text-zinc-500">No orders in this month.</p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                          {profileData.monthlyStats.orders.map((o) => (
                            <div
                              key={o._id}
                              className="p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 flex items-center justify-between gap-2"
                            >
                              <div>
                                <p className="font-extrabold text-red-600">{o.orderNumber}</p>
                                <p className="text-[11px] text-zinc-500">{formatISTDateTime(o.createdAt)}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-extrabold">₹{o.totalAmount}</p>
                                <p className="text-[11px] inline-flex items-center gap-1">
                                  {o.paymentStatus === 'Paid' && o.status !== 'Cancelled' ? (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  ) : o.status === 'Cancelled' ? (
                                    <XCircle className="w-3 h-3 text-red-600" />
                                  ) : null}
                                  {o.status} ({o.paymentStatus})
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => !deleting && setDeleteTarget(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#231510] border-2 border-red-500/40 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-extrabold text-lg text-red-600 flex items-center gap-2">
              <Trash2 className="w-5 h-5" /> Permanently Delete Customer?
            </h3>
            <p className="text-xs sm:text-sm text-[#4B362E] dark:text-zinc-300 leading-relaxed">
              You are about to permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.customerId || deleteTarget.email}).
              <br /><br />
              • Personal account info &amp; login sessions will be permanently erased.<br />
              • Historical orders &amp; bookings will be anonymized.<br />
              • Financial payment records &amp; audit logs will be preserved.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCustomer}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
