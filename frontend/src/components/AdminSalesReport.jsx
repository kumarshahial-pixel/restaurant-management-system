import { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  TrendingUp,
  TrendingDown,
  Award,
  RotateCcw,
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
import { useSocket } from '../context/SocketContext';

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

export default function AdminSalesReport() {
  const { addToast } = useSocket();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState('all');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async (y = year, m = month) => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/sales-report', {
        params: { year: y, month: y === 'all' ? 'all' : m },
      });
      setReport(data);
    } catch {
      addToast('Error', 'Unable to load Sales & Popularity Report.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(year, month);
  }, [year, month]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <BarChart3 className="w-4 h-4" /> Monthly &amp; Yearly Analytics
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
            Sales &amp; Popularity Report {report?.periodLabel ? `– ${report.periodLabel}` : ''}
          </h2>
          <p className="text-sm text-amber-100/90 mt-1">
            Calculated from verified/paid non-cancelled orders in MongoDB (IST • Asia/Kolkata)
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadReport()}
          className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-bold inline-flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Year & Month Filters */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#6B4F43] dark:text-[#FACC15]">
          <Calendar className="w-5 h-5 text-red-600" />
          <span>Filter Report:</span>
        </div>

        <select
          aria-label="Report Year"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-extrabold outline-none focus:border-red-600"
        >
          <option value="all">All-Time</option>
          {(report?.availableYears || [2027, 2026, 2025, 2024]).map((yr) => (
            <option key={yr} value={String(yr)}>
              {yr}
            </option>
          ))}
        </select>

        <select
          aria-label="Report Month"
          disabled={year === 'all'}
          value={year === 'all' ? 'all' : month}
          onChange={(e) => setMonth(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-extrabold outline-none focus:border-red-600 disabled:opacity-50"
        >
          {MONTHS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {loading || !report ? (
        <div className="p-12 text-center text-base text-[#6B4F43] dark:text-zinc-400 font-semibold">
          Loading Sales &amp; Popularity Report...
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Total Sales</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#B91C1C] mt-1">{formatINR(report.totalSales)}</p>
              {report.growthPercent !== null && (
                <span
                  className={`mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                    report.growthPercent >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}
                >
                  {report.growthPercent >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  {report.growthPercent >= 0 ? `+${report.growthPercent}%` : `${report.growthPercent}%`} vs prev
                </span>
              )}
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Total Orders</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#2D1B14] dark:text-white mt-1">{report.totalOrders}</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Paid Orders</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1">{report.paidOrders}</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Pending Payments</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">{report.pendingPayments}</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Cancelled</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-zinc-500 mt-1">{report.cancelledOrders}</p>
            </div>

            <div className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm">
              <p className="text-sm font-bold text-[#6B4F43] dark:text-zinc-400">Refunds</p>
              <p className="text-2xl sm:text-3xl font-extrabold text-red-600 mt-1">{formatINR(report.refundsTotal)}</p>
            </div>
          </div>

          {/* Selected Year Month-wise Sales Chart */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
            <h3 className="text-xl font-extrabold text-[#2D1B14] dark:text-white">
              {year === 'all' ? 'Current Year' : year} Month-wise Sales (Jan – Dec)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.yearlyMonthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Bar dataKey="sales" fill="#B91C1C" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Selling Food Items Ranking */}
          <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
            <h3 className="text-xl font-extrabold text-[#2D1B14] dark:text-white flex items-center gap-2">
              <Award className="w-6 h-6 text-[#EAB308]" /> Top Selling Food Items ({report.periodLabel})
            </h3>

            {report.topSellingItems.length === 0 ? (
              <div className="p-8 text-center text-base text-[#6B4F43] dark:text-zinc-400">
                No paid orders recorded for {report.periodLabel}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b-2 border-[#EAD8C8] dark:border-zinc-800 text-sm uppercase text-[#6B4F43] dark:text-zinc-400">
                      <th className="py-3.5 px-3">Rank</th>
                      <th className="py-3.5 px-3">Food Item</th>
                      <th className="py-3.5 px-3 text-right">Quantity Sold</th>
                      <th className="py-3.5 px-3 text-right">Orders</th>
                      <th className="py-3.5 px-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E2D6] dark:divide-zinc-800 text-sm sm:text-base">
                    {report.topSellingItems.map((item, idx) => (
                      <tr key={`${item.name}-${idx}`} className="hover:bg-[#FFF8F0] dark:hover:bg-zinc-900/60">
                        <td className="py-4 px-3 font-extrabold text-[#B91C1C]">#{idx + 1}</td>
                        <td className="py-4 px-3 font-bold text-[#2D1B14] dark:text-white">{item.name}</td>
                        <td className="py-4 px-3 text-right font-extrabold">{item.quantitySold}</td>
                        <td className="py-4 px-3 text-right font-semibold text-[#6B4F43] dark:text-zinc-300">{item.orderCount}</td>
                        <td className="py-4 px-3 text-right font-extrabold text-emerald-600">{formatINR(item.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
