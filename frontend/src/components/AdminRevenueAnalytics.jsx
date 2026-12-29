import { useEffect, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Calendar,
  BarChart3,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const PRESETS = [
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'this_year', label: 'This Year' },
  { id: 'last_year', label: 'Last Year' },
  { id: 'custom', label: 'Custom Date Range' },
];

const MONTHS = [
  { id: 'all', label: 'All Months' },
  { id: '1', label: 'January' },
  { id: '2', label: 'February' },
  { id: '3', label: 'March' },
  { id: '4', label: 'April' },
  { id: '5', label: 'May' },
  { id: '6', label: 'June' },
  { id: '7', label: 'July' },
  { id: '8', label: 'August' },
  { id: '9', label: 'September' },
  { id: '10', label: 'October' },
  { id: '11', label: 'November' },
  { id: '12', label: 'December' },
];

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export default function AdminRevenueAnalytics() {
  const { addToast } = useSocket();
  const [preset, setPreset] = useState('this_week');
  const [selectedYear, setSelectedYear] = useState(String(new Date().getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = async (p = preset, s = startDate, e = endDate, y = selectedYear, m = selectedMonth) => {
    setLoading(true);
    try {
      const params = { preset: p, year: y, month: m };
      if (p === 'custom' && s && e) {
        params.startDate = s;
        params.endDate = e;
      }
      const res = await api.get('/admin/revenue-analytics', { params });
      setData(res.data);
    } catch {
      addToast('Error', 'Unable to load revenue analytics.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (preset !== 'custom') {
      loadAnalytics(preset, startDate, endDate, selectedYear, selectedMonth);
    } else if (startDate && endDate) {
      loadAnalytics('custom', startDate, endDate, selectedYear, selectedMonth);
    }
  }, [preset, startDate, endDate, selectedYear, selectedMonth]);

  const GrowthBadge = ({ pct }) => {
    const up = pct >= 0;
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
          up ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
        }`}
      >
        {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        {up ? `+${pct}%` : `${pct}%`}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <BarChart3 className="w-3.5 h-3.5" /> MongoDB Collected Revenue
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Revenue Analytics</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Counts only verified/paid non-cancelled orders • Excludes pending UPI/QR &amp; unpaid COD • IST (Asia/Kolkata)
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadAnalytics()}
          className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Filters: Year & Month Dropdowns + Quick Presets */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-[#F0E2D6] dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#6B4F43] dark:text-[#FACC15]">
            <Calendar className="w-4 h-4 text-red-600" />
            <span>Select Year &amp; Month:</span>
          </div>
          <select
            aria-label="Select Year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-extrabold outline-none focus:border-red-600"
          >
            {(data?.availableYears || [2027, 2026, 2025, 2024]).map((yr) => (
              <option key={yr} value={String(yr)}>
                {yr}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-extrabold outline-none focus:border-red-600"
          >
            {MONTHS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                preset === p.id
                  ? 'bg-[#B91C1C] text-white shadow'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800 text-xs">
            <Calendar className="w-4 h-4 text-red-600" />
            <label className="font-bold flex items-center gap-2">
              From:
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </label>
            <label className="font-bold flex items-center gap-2">
              To:
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </label>
          </div>
        )}
      </div>

      {loading || !data ? (
        <div className="p-12 text-center text-sm text-[#6B4F43] dark:text-zinc-400">Loading revenue analytics...</div>
      ) : (
        <>
          {/* All-Time Revenue vs Selected Period (Month/Year) */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="p-6 rounded-3xl bg-gradient-to-br from-[#2D1B14] to-[#4B3025] text-white border border-[#FACC15]/40 shadow-md space-y-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
                All-Time Collected Revenue
              </span>
              <div className="text-3xl sm:text-4xl font-extrabold">{formatINR(data.allTime?.netRevenue)}</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/15 text-xs">
                <div><span className="opacity-75 block">Total Orders</span><strong>{data.allTime?.totalOrders || 0}</strong></div>
                <div><span className="opacity-75 block">Paid Orders</span><strong className="text-emerald-300">{data.allTime?.paidOrders || 0}</strong></div>
                <div><span className="opacity-75 block">Pending Payments</span><strong className="text-amber-300">{data.allTime?.pendingPayments || 0}</strong></div>
                <div><span className="opacity-75 block">Cancelled / Refunds</span><strong className="text-red-300">{data.allTime?.cancelledOrders || 0} / {formatINR(data.allTime?.refundsTotal)}</strong></div>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border-2 border-[#B91C1C]/40 shadow-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-red-600">
                  Selected Period: {data.selectedPeriod?.label}
                </span>
                <GrowthBadge pct={data.selectedPeriod?.growthPercent || 0} />
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-[#B91C1C]">
                {formatINR(data.selectedPeriod?.netRevenue)}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-[#EAD8C8] dark:border-zinc-800 text-xs">
                <div><span className="text-[#6B4F43] dark:text-zinc-400 block">Total Orders</span><strong>{data.selectedPeriod?.totalOrders || 0}</strong></div>
                <div><span className="text-[#6B4F43] dark:text-zinc-400 block">Paid Orders</span><strong className="text-emerald-600">{data.selectedPeriod?.paidOrders || 0}</strong></div>
                <div><span className="text-[#6B4F43] dark:text-zinc-400 block">Pending Pay</span><strong className="text-amber-600">{data.selectedPeriod?.pendingPayments || 0}</strong></div>
                <div><span className="text-[#6B4F43] dark:text-zinc-400 block">Cancelled</span><strong className="text-zinc-500">{data.selectedPeriod?.cancelledOrders || 0}</strong></div>
                <div><span className="text-[#6B4F43] dark:text-zinc-400 block">Refunds</span><strong className="text-red-600">{formatINR(data.selectedPeriod?.refundsTotal)}</strong></div>
              </div>
            </div>
          </div>

          {/* Weekly / Monthly / Yearly Comparison Cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {[
              { title: 'Weekly Revenue (Mon–Sun)', obj: data.weekly, prevLabel: 'vs previous week' },
              { title: 'Monthly Revenue', obj: data.monthly, prevLabel: 'vs previous month' },
              { title: 'Yearly Revenue (Jan–Dec)', obj: data.yearly, prevLabel: 'vs previous year' },
            ].map(({ title, obj, prevLabel }) => (
              <div
                key={title}
                className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-[#6B4F43] dark:text-zinc-400">{title}</span>
                  <GrowthBadge pct={obj.growthPercent} />
                </div>
                <div className="text-3xl font-extrabold text-[#B91C1C]">{formatINR(obj.netRevenue)}</div>
                <div className="flex flex-wrap gap-3 text-xs text-[#6B4F43] dark:text-zinc-400 font-semibold">
                  <span>Paid Orders: <strong className="text-[#2D1B14] dark:text-white">{obj.paidOrders}</strong></span>
                  <span>Total Orders: <strong>{obj.totalOrders}</strong></span>
                  <span>Prev: {formatINR(obj.previousRevenue)} ({prevLabel})</span>
                </div>
              </div>
            ))}
          </div>

          {/* Filtered Selection Summary + Payment Breakdown */}
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Net Collected</p>
                <p className="text-xl font-extrabold text-emerald-600 mt-1">{formatINR(data.filtered.netRevenue)}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Gross Collected</p>
                <p className="text-xl font-extrabold text-[#2D1B14] dark:text-white mt-1">{formatINR(data.filtered.grossRevenue)}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Refunds</p>
                <p className="text-xl font-extrabold text-red-600 mt-1">{formatINR(data.filtered.refundsTotal)}</p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Paid / Total Orders</p>
                <p className="text-xl font-extrabold text-[#B91C1C] mt-1">
                  {data.filtered.paidOrders} / {data.filtered.totalOrders}
                </p>
              </div>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2">
              <p className="text-xs font-extrabold uppercase text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1.5">
                <IndianRupee className="w-3.5 h-3.5 text-red-600" /> Payment Method Breakdown
              </p>
              {data.filtered.paymentMethodBreakdown.length === 0 ? (
                <p className="text-xs text-zinc-500">No collected payments in selected range.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {data.filtered.paymentMethodBreakdown.map((m) => (
                    <div key={m.method} className="flex justify-between font-bold">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> {m.method} ({m.count})
                      </span>
                      <span className="text-[#B91C1C]">{formatINR(m.revenue)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Weekly Bar Chart & Monthly Line Chart */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
              <h3 className="font-extrabold text-lg">Weekly Revenue (Mon – Sun)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.weekly.series}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip formatter={(val) => formatINR(val)} />
                    <Bar dataKey="revenue" fill="#B91C1C" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
              <h3 className="font-extrabold text-lg">Monthly Daily Revenue</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthly.series}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip formatter={(val) => formatINR(val)} />
                    <Line type="monotone" dataKey="revenue" stroke="#EAB308" strokeWidth={3} dot={{ r: 3, fill: '#B91C1C' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Selected Year Jan-Dec Bar Chart */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
            <h3 className="font-extrabold text-lg">
              {selectedYear} Month-wise Revenue (January – December)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.selectedYearMonthlySeries || data.yearly.series}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="revenue" fill="#D97706" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
