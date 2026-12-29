import { useMemo, useState } from 'react';
import {
  Search,
  Volume2,
  VolumeX,
  BellRing,
  CheckCircle2,
  XCircle,
  ChefHat,
  Package,
  Truck,
  Eye,
  X,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Clock,
  Printer,
  FileDown,
  ArrowUpDown,
  RefreshCw,
  CalendarDays,
  ShieldCheck,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import PrintableOrderReceipt from './PrintableOrderReceipt';
import { formatISTDate, formatISTTime, formatISTDateTime, getISTDateKey, resolveMediaUrl } from '../utils/dateTime';

const STATUS_TABS = [
  'All',
  'Order Placed',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'COD Pending',
  'UPI / QR Pending',
];

const DATE_PRESETS = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: "Today's Orders" },
  { id: 'yesterday', label: "Yesterday's Orders" },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'custom', label: 'Custom Date Range' },
];

const normalizeStatus = (status) => {
  if (status === 'Pending' || status === 'Placed') return 'Order Placed';
  if (status === 'Ready' || status === 'Served') return 'Ready for Pickup';
  if (status === 'Completed') return 'Delivered';
  return status;
};

const statusBadgeStyle = (status) => {
  switch (normalizeStatus(status)) {
    case 'Order Placed':
      return 'bg-[#FACC15]/25 text-[#713F12] dark:text-[#FACC15] border-[#FACC15]';
    case 'Confirmed':
      return 'bg-blue-100 text-blue-800 border-blue-300';
    case 'Preparing':
      return 'bg-orange-100 text-orange-800 border-orange-300';
    case 'Ready for Pickup':
      return 'bg-purple-100 text-purple-800 border-purple-300';
    case 'Out for Delivery':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Delivered':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'Cancelled':
      return 'bg-red-100 text-red-800 border-red-300';
    default:
      return 'bg-zinc-100 text-zinc-800 border-zinc-300';
  }
};

export default function AdminOnlineOrders({
  orders = [],
  newOrderIds = new Set(),
  soundEnabled = true,
  setSoundEnabled,
  onClearNewBadge,
  onReload,
}) {
  const { addToast } = useSocket();
  const [statusTab, setStatusTab] = useState('All');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [datePreset, setDatePreset] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showSummary, setShowSummary] = useState(true);

  const [detailOrder, setDetailOrder] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [retryingReceiptId, setRetryingReceiptId] = useState(null);

  const [screenshotModal, setScreenshotModal] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [verifyPayTarget, setVerifyPayTarget] = useState(null);
  const [verifyConfirmChecked, setVerifyConfirmChecked] = useState(false);
  const [rejectPayTarget, setRejectPayTarget] = useState(null);
  const [rejectPayReason, setRejectPayReason] = useState('');
  const [payBusyId, setPayBusyId] = useState(null);

  const stats = useMemo(() => {
    const counts = {
      newOrders: 0,
      confirmed: 0,
      preparing: 0,
      ready: 0,
      outForDelivery: 0,
      delivered: 0,
      cancelled: 0,
      pendingVerification: 0,
      totalSales: 0,
    };
    orders.forEach((o) => {
      const s = normalizeStatus(o.status);
      if (s === 'Order Placed') counts.newOrders += 1;
      else if (s === 'Confirmed') counts.confirmed += 1;
      else if (s === 'Preparing') counts.preparing += 1;
      else if (s === 'Ready for Pickup') counts.ready += 1;
      else if (s === 'Out for Delivery') counts.outForDelivery += 1;
      else if (s === 'Delivered') counts.delivered += 1;
      else if (s === 'Cancelled') counts.cancelled += 1;
      if (['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Pending Verification') {
        counts.pendingVerification += 1;
      }
      if (o.paymentStatus === 'Paid' && s !== 'Cancelled') counts.totalSales += Number(o.totalAmount || 0);
    });
    return counts;
  }, [orders]);

  const dateWiseSummary = useMemo(() => {
    const map = new Map();
    orders.forEach((o) => {
      const key = getISTDateKey(o.createdAt);
      if (!key) return;
      const existing = map.get(key) || { dateKey: key, label: formatISTDate(o.createdAt), count: 0, revenue: 0 };
      existing.count += 1;
      if (normalizeStatus(o.status) !== 'Cancelled') {
        existing.revenue += Number(o.totalAmount || 0);
      }
      map.set(key, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 14);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const todayKey = getISTDateKey(new Date());
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayKey = getISTDateKey(yesterdayDate);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysKey = getISTDateKey(sevenDaysAgo);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    const thirtyDaysKey = getISTDateKey(thirtyDaysAgo);

    return orders
      .filter((o) => {
        const s = normalizeStatus(o.status);
        if (statusTab === 'COD Pending') {
          if (!(o.paymentMethod === 'COD' && o.paymentStatus === 'Pending')) return false;
        } else if (statusTab === 'UPI / QR Pending') {
          if (!(['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Pending Verification')) return false;
        } else if (statusTab !== 'All' && s !== statusTab) {
          return false;
        }

        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const match =
            o.orderNumber?.toLowerCase().includes(q) ||
            o.user?.customerId?.toLowerCase().includes(q) ||
            o.customerName?.toLowerCase().includes(q) ||
            o.customerPhone?.toLowerCase().includes(q) ||
            o.customerEmail?.toLowerCase().includes(q);
          if (!match) return false;
        }

        if (datePreset !== 'all') {
          const orderKey = getISTDateKey(o.createdAt);
          if (!orderKey) return false;
          if (datePreset === 'today' && orderKey !== todayKey) return false;
          if (datePreset === 'yesterday' && orderKey !== yesterdayKey) return false;
          if (datePreset === '7d' && orderKey < sevenDaysKey) return false;
          if (datePreset === '30d' && orderKey < thirtyDaysKey) return false;
          if (datePreset === 'custom') {
            if (customStart && orderKey < customStart) return false;
            if (customEnd && orderKey > customEnd) return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return sortOrder === 'oldest' ? ta - tb : tb - ta;
      });
  }, [orders, statusTab, search, datePreset, customStart, customEnd, sortOrder]);

  const updateStatus = async (orderId, nextStatus, rejectionReason = '') => {
    setUpdatingId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, {
        status: nextStatus,
        ...(rejectionReason ? { rejectionReason } : {}),
      });
      addToast('Order Updated', `Status changed to ${nextStatus}`, 'success');
      if (detailOrder?._id === orderId) setDetailOrder(data);
      if (onReload) await onReload();
    } catch (err) {
      addToast('Action Blocked', err.response?.data?.message || 'Could not update status', 'error');
    } finally {
      setUpdatingId(null);
      setRejectTarget(null);
      setRejectReason('');
    }
  };

  const handleRetryReceipt = async (orderId) => {
    setRetryingReceiptId(orderId);
    try {
      const { data } = await api.post(`/orders/${orderId}/retry-receipt`);
      addToast('Receipt Sent', 'Delivery email receipt sent to customer.', 'success');
      if (detailOrder?._id === orderId && data.order) setDetailOrder(data.order);
      if (onReload) await onReload();
    } catch (err) {
      addToast('Email Failed', err.response?.data?.message || 'Could not send receipt email.', 'error');
    } finally {
      setRetryingReceiptId(null);
    }
  };

  const downloadPdf = async (order) => {
    try {
      const res = await api.get(`/orders/${order._id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ChilliExpress-${order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      addToast('Error', 'Unable to download PDF receipt.', 'error');
    }
  };

  const handleVerifyPayment = async () => {
    if (!verifyPayTarget || !verifyConfirmChecked) return;
    setPayBusyId(verifyPayTarget._id);
    try {
      await api.post(`/admin/qr-payments/${verifyPayTarget._id}/verify`, {
        confirmedActualTransaction: true,
      });
      addToast('Payment Verified', `${verifyPayTarget.orderNumber} marked as Paid.`, 'success');
      setVerifyPayTarget(null);
      setVerifyConfirmChecked(false);
      if (onReload) await onReload();
    } catch (err) {
      addToast('Verification Failed', err.response?.data?.message || 'Could not verify payment.', 'error');
    } finally {
      setPayBusyId(null);
    }
  };

  const handleRejectPayment = async () => {
    if (!rejectPayTarget || !rejectPayReason.trim()) return;
    setPayBusyId(rejectPayTarget._id);
    try {
      await api.post(`/admin/qr-payments/${rejectPayTarget._id}/reject`, {
        reason: rejectPayReason.trim(),
      });
      addToast('Payment Rejected', `${rejectPayTarget.orderNumber} marked as Rejected.`, 'info');
      setRejectPayTarget(null);
      setRejectPayReason('');
      if (onReload) await onReload();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not reject payment.', 'error');
    } finally {
      setPayBusyId(null);
    }
  };

  const downloadScreenshot = async (order) => {
    const src = resolveMediaUrl(order.paymentScreenshot);
    if (!src) return;
    try {
      const resp = await fetch(src);
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payment-${order.orderNumber}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(src, '_blank', 'noreferrer');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sound Control */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <BellRing className="w-3.5 h-3.5" /> Live Online Orders Desk
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Online Orders &amp; Receipts</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Razorpay, UPI QR &amp; COD orders • IST Timestamps (Asia/Kolkata)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {stats.pendingVerification > 0 && (
            <button
              type="button"
              onClick={() => setStatusTab('UPI / QR Pending')}
              className="px-4 py-2.5 rounded-xl bg-amber-400 text-[#2D1B14] text-xs font-extrabold shadow inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {stats.pendingVerification} Pending Verification
            </button>
          )}
          {newOrderIds.size > 0 && (
            <button
              onClick={onClearNewBadge}
              className="px-4 py-2.5 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold shadow"
            >
              {newOrderIds.size} New Order(s) • Mark Seen
            </button>
          )}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-bold inline-flex items-center gap-2"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#FACC15]" /> : <VolumeX className="w-4 h-4 text-zinc-300" />}
            {soundEnabled ? 'Sound On' : 'Sound Muted'}
          </button>
        </div>
      </div>

      {/* 8 Summary Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'New Orders', val: stats.newOrders, cls: 'text-red-600' },
          { label: 'Confirmed', val: stats.confirmed, cls: 'text-blue-600' },
          { label: 'Preparing', val: stats.preparing, cls: 'text-orange-600' },
          { label: 'Ready Pickup', val: stats.ready, cls: 'text-purple-600' },
          { label: 'Out Delivery', val: stats.outForDelivery, cls: 'text-amber-600' },
          { label: 'Delivered', val: stats.delivered, cls: 'text-emerald-600' },
          { label: 'Cancelled', val: stats.cancelled, cls: 'text-zinc-500' },
          { label: 'Online Sales', val: `₹${stats.totalSales}`, cls: 'text-[#B91C1C]' },
        ].map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-xs"
          >
            <p className="text-[11px] font-bold text-[#6B4F43] dark:text-zinc-400">{card.label}</p>
            <p className={`text-xl font-extrabold mt-1 ${card.cls}`}>{card.val}</p>
          </div>
        ))}
      </div>

      {/* Date-Wise Order Summary */}
      {dateWiseSummary.length > 0 && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#6B4F43] dark:text-[#FACC15] flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-red-600" /> Date-Wise Order Summary (IST)
            </h3>
            <button
              type="button"
              onClick={() => setShowSummary(!showSummary)}
              className="text-xs font-bold text-red-600 hover:underline"
            >
              {showSummary ? 'Hide' : 'Show'}
            </button>
          </div>
          {showSummary && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {dateWiseSummary.map((d) => (
                <button
                  key={d.dateKey}
                  type="button"
                  onClick={() => {
                    setDatePreset('custom');
                    setCustomStart(d.dateKey);
                    setCustomEnd(d.dateKey);
                  }}
                  className={`shrink-0 px-3.5 py-2 rounded-xl border text-left transition-all ${
                    datePreset === 'custom' && customStart === d.dateKey && customEnd === d.dateKey
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                      : 'bg-[#FFF8F0] dark:bg-zinc-900 border-[#EAD8C8] dark:border-zinc-700 hover:border-red-500'
                  }`}
                >
                  <div className="text-[11px] font-bold opacity-80">{d.label}</div>
                  <div className="text-xs font-extrabold">
                    {d.count} Order{d.count === 1 ? '' : 's'} &bull; ₹{d.revenue}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search, Sorting & Date Range Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order ID (CE-ORD-...), Customer Name, Phone, or Email..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold">
              <ArrowUpDown className="w-3.5 h-3.5 text-red-600" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="bg-transparent outline-none font-bold"
              >
                <option value="newest">Newest Orders First</option>
                <option value="oldest">Oldest Orders First</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold">
              <Calendar className="w-3.5 h-3.5 text-red-600" />
              <select
                value={datePreset}
                onChange={(e) => setDatePreset(e.target.value)}
                className="bg-transparent outline-none font-bold"
              >
                {DATE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800 text-xs">
            <label className="font-bold flex items-center gap-2">
              From:
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </label>
            <label className="font-bold flex items-center gap-2">
              To:
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setDatePreset('all');
                setCustomStart('');
                setCustomEnd('');
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-bold hover:text-red-600"
            >
              Reset Date Filter
            </button>
          </div>
        )}
      </div>

      {/* Status Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_TABS.map((t) => (
          <button
            key={t}
            onClick={() => setStatusTab(t)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-extrabold transition-all ${
              statusTab === t
                ? 'bg-[#B91C1C] text-white shadow'
                : 'bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-[#4B362E] dark:text-zinc-300 hover:border-red-500'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-sm text-[#6B4F43]">
          No online orders match the selected filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((o) => {
            const norm = normalizeStatus(o.status);
            const isNew = newOrderIds.has(o._id);
            const busy = updatingId === o._id;
            const orderDate = formatISTDate(o.createdAt);
            const orderTime = o.createdAt ? formatISTTime(o.createdAt) : 'Time unavailable';

            return (
              <div
                key={o._id}
                className={`p-5 rounded-3xl bg-white dark:bg-[#231510] border-2 transition-all space-y-4 shadow-sm ${
                  isNew
                    ? 'border-[#FACC15] ring-4 ring-[#FACC15]/25'
                    : 'border-[#EAD8C8] dark:border-zinc-800'
                }`}
              >
                {/* Top Summary Bar */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isNew && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FACC15] text-[#2D1B14] text-[10px] font-extrabold uppercase animate-pulse">
                          NEW
                        </span>
                      )}
                      <span className="font-extrabold text-lg text-red-600">{o.orderNumber}</span>
                      <span className="font-extrabold text-base text-[#2D1B14] dark:text-[#FACC15]">| ₹{o.totalAmount}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#2D1B14] text-[#FACC15]">
                        {o.orderType}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${statusBadgeStyle(o.status)}`}>
                        {norm}
                      </span>
                    </div>

                    {/* Prominent IST Date & Time directly on Card */}
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[#4B362E] dark:text-amber-100">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700">
                        <Calendar className="w-3.5 h-3.5 text-red-600" />
                        Order Date: {orderDate}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700">
                        <Clock className="w-3.5 h-3.5 text-red-600" />
                        Order Time: {orderTime}
                      </span>
                      {o.orderType === 'Delivery' && Number(o.deliveryDistanceKm) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
                          <MapPin className="w-3.5 h-3.5 text-red-600" /> Distance: {o.deliveryDistanceKm} KM
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">₹{o.totalAmount}</p>
                    <div className="flex items-center justify-end gap-1.5 text-xs font-bold mt-0.5">
                      <span>Payment: {o.paymentMethod}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-extrabold ${
                          o.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : o.paymentStatus === 'Rejected' || o.paymentStatus === 'Failed'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Customer Info & Address */}
                <div className="grid md:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs">
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm text-[#2D1B14] dark:text-white flex flex-wrap items-center gap-2">
                      <span>Customer: {o.customerName}</span>
                      {o.user?.customerId && (
                        <span className="px-2 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] font-mono text-[10px] font-extrabold">
                          {o.user.customerId}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[#6B4F43] dark:text-zinc-300 font-semibold">
                      <Phone className="w-3.5 h-3.5 text-red-600" /> {o.customerPhone}
                    </div>
                    <div className="flex items-center gap-1.5 text-[#6B4F43] dark:text-zinc-300">
                      <Mail className="w-3.5 h-3.5 text-red-600" /> {o.customerEmail || 'No email'}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-extrabold text-[#785C50] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-600" />
                      {o.orderType === 'Delivery' ? 'Delivery Address' : 'Pickup / Table Info'}
                    </div>
                    {o.orderType === 'Delivery' && o.deliveryAddress?.street ? (
                      <p className="text-[#2D1B14] dark:text-zinc-200">
                        {o.deliveryAddress.street}, {o.deliveryAddress.city} - {o.deliveryAddress.pincode}
                        {o.deliveryDistanceKm ? ` (${o.deliveryDistanceKm} KM)` : ''}
                      </p>
                    ) : (
                      <p className="text-[#2D1B14] dark:text-zinc-200">
                        {o.orderType} {o.tableNumber ? `• Table ${o.tableNumber}` : ''}
                      </p>
                    )}
                    {o.specialInstructions && (
                      <p className="text-orange-600 font-semibold italic">Note: {o.specialInstructions}</p>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="flex flex-wrap gap-2">
                  {o.items.map((it, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs font-bold"
                    >
                      {it.quantity}× {it.name} (₹{it.price * it.quantity})
                    </span>
                  ))}
                </div>

                {/* Inline UPI / QR Payment Verification Panel */}
                {['QR', 'UPI'].includes(o.paymentMethod) && (
                  <div className="p-3.5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#FACC15]/50 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="font-extrabold text-[#2D1B14] dark:text-white flex flex-wrap items-center gap-2">
                        <span>{o.paymentMethod} Payment</span>
                        {o.upiAppSelected && (
                          <span className="px-2 py-0.5 rounded bg-zinc-200 dark:bg-zinc-800 text-[11px]">{o.upiAppSelected}</span>
                        )}
                        {o.upiPaymentRef && <span className="font-mono text-[11px] text-red-600">{o.upiPaymentRef}</span>}
                      </div>
                      <div className="text-[#6B4F43] dark:text-zinc-400">
                        {o.upiIdUsed && <span>UPI ID: <strong>{o.upiIdUsed}</strong> &bull; </span>}
                        {o.paymentSubmittedAt ? (
                          <span>Proof Uploaded: {formatISTDateTime(o.paymentSubmittedAt)}</span>
                        ) : (
                          <span>No screenshot uploaded (Optional)</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {o.paymentScreenshot && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setZoomLevel(1);
                              setScreenshotModal({ src: resolveMediaUrl(o.paymentScreenshot), order: o });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 font-bold inline-flex items-center gap-1 hover:border-red-600"
                          >
                            <Eye className="w-3.5 h-3.5 text-red-600" /> View Screenshot
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadScreenshot(o)}
                            className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 font-bold inline-flex items-center gap-1 hover:border-red-600"
                          >
                            <Download className="w-3.5 h-3.5 text-red-600" /> Download
                          </button>
                        </>
                      )}

                      {o.paymentStatus !== 'Paid' && (
                        <button
                          type="button"
                          disabled={payBusyId === o._id}
                          onClick={() => {
                            setVerifyPayTarget(o);
                            setVerifyConfirmChecked(false);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verify Payment
                        </button>
                      )}
                      {o.paymentStatus !== 'Paid' && o.paymentStatus !== 'Rejected' && (
                        <button
                          type="button"
                          disabled={payBusyId === o._id}
                          onClick={() => {
                            setRejectPayTarget(o);
                            setRejectPayReason('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject Payment
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800">
                  <div className="flex flex-wrap gap-2">
                    {norm === 'Order Placed' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(o._id, 'Confirmed')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accept Order
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => setRejectTarget(o)}
                          className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject Order
                        </button>
                      </>
                    )}

                    {norm === 'Confirmed' && (
                      <button
                        disabled={busy}
                        onClick={() => updateStatus(o._id, 'Preparing')}
                        className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ChefHat className="w-3.5 h-3.5" /> Start Preparing
                      </button>
                    )}

                    {norm === 'Preparing' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(o._id, 'Ready for Pickup')}
                          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Package className="w-3.5 h-3.5" /> Mark Ready for Pickup
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(o._id, 'Out for Delivery')}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Truck className="w-3.5 h-3.5" /> Mark Out for Delivery
                        </button>
                      </>
                    )}

                    {norm === 'Ready for Pickup' && (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(o._id, 'Out for Delivery')}
                          className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Truck className="w-3.5 h-3.5" /> Mark Out for Delivery
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => updateStatus(o._id, 'Delivered')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                        </button>
                      </>
                    )}

                    {norm === 'Out for Delivery' && (
                      <button
                        disabled={busy}
                        onClick={() => updateStatus(o._id, 'Delivered')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Delivered
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setReceiptOrder(o)}
                      className="px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold hover:brightness-95 inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Receipt
                    </button>
                    <button
                      onClick={() => setDetailOrder(o)}
                      className="px-3.5 py-2 rounded-xl bg-[#2D1B14] text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> Order Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-red-500/40 shadow-2xl">
            <h3 className="text-xl font-extrabold text-red-600">Reject Order {rejectTarget.orderNumber}</h3>
            <p className="text-xs text-[#6B4F43] dark:text-zinc-300">
              Please provide a reason for rejecting/cancelling this order (visible to the customer).
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Item out of stock / Outside delivery radius..."
              className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  updateStatus(rejectTarget._id, 'Cancelled', rejectReason.trim() || 'Rejected by Chilli Express Admin')
                }
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-extrabold"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Order Details Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 space-y-5 border-2 border-[#FACC15]/50 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C8] dark:border-zinc-800 pb-4">
              <div>
                <h3 className="text-2xl font-extrabold text-red-600">{detailOrder.orderNumber}</h3>
                <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">
                  Placed: {formatISTDateTime(detailOrder.createdAt)} IST &bull; Status: {normalizeStatus(detailOrder.status)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReceiptOrder(detailOrder)}
                  className="px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> Print Receipt
                </button>
                <button
                  onClick={() => downloadPdf(detailOrder)}
                  className="px-3.5 py-2 rounded-xl bg-[#2D1B14] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <FileDown className="w-4 h-4" /> Download PDF
                </button>
                <button onClick={() => setDetailOrder(null)} className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Customer & Delivery Info */}
            <div className="grid sm:grid-cols-2 gap-4 text-xs p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
              <div className="space-y-1">
                <div className="font-extrabold text-sm text-[#2D1B14] dark:text-white">{detailOrder.customerName}</div>
                <div><strong>Phone:</strong> {detailOrder.customerPhone}</div>
                <div><strong>Email:</strong> {detailOrder.customerEmail || 'N/A'}</div>
                <div><strong>Order Type:</strong> {detailOrder.orderType}{detailOrder.tableNumber ? ` (Table ${detailOrder.tableNumber})` : ''}</div>
              </div>
              <div className="space-y-1">
                <div><strong>Payment:</strong> {detailOrder.paymentMethod} ({detailOrder.paymentStatus})</div>
                {detailOrder.razorpayPaymentId && <div><strong>Razorpay ID:</strong> {detailOrder.razorpayPaymentId}</div>}
                {detailOrder.orderType === 'Delivery' && detailOrder.deliveryAddress?.street && (
                  <div>
                    <strong>Address:</strong> {detailOrder.deliveryAddress.street}, {detailOrder.deliveryAddress.city} - {detailOrder.deliveryAddress.pincode}
                    {detailOrder.deliveryDistanceKm ? ` (${detailOrder.deliveryDistanceKm} KM)` : ''}
                  </div>
                )}
              </div>
            </div>

            {/* QR Screenshot if present */}
            {detailOrder.paymentScreenshot && (
              <div className="p-3 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-center justify-between gap-4">
                <div className="text-xs">
                  <p className="font-extrabold">UPI Payment Screenshot</p>
                  <p className="text-[#6B4F43] dark:text-zinc-400">Status: {detailOrder.paymentStatus}</p>
                </div>
                <img
                  src={resolveMediaUrl(detailOrder.paymentScreenshot)}
                  alt="Payment Screenshot"
                  className="w-20 h-20 object-cover rounded-xl border border-zinc-300"
                />
              </div>
            )}

            {/* Food Items with Images, Variants & Individual Prices */}
            <div className="space-y-2.5 border-t border-b border-[#EAD8C8] dark:border-zinc-800 py-4">
              <h4 className="text-xs font-extrabold uppercase text-[#785C50]">Ordered Items</h4>
              <div className="space-y-2">
                {detailOrder.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={it.image || 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=120&q=80'}
                        alt={it.name}
                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{it.name}</p>
                        <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                          Qty: {it.quantity} &times; ₹{it.price}
                          {it.portion && it.portion !== 'Regular' ? ` • Variant: ${it.portion}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-extrabold text-sm text-red-600 shrink-0">₹{it.price * it.quantity}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 text-xs space-y-1">
                <div className="flex justify-between"><span>Subtotal</span><span className="font-bold">₹{detailOrder.subtotal}</span></div>
                <div className="flex justify-between text-emerald-600 font-bold"><span>Discount</span><span>-₹{detailOrder.discountAmount || 0}</span></div>
                <div className="flex justify-between"><span>Delivery Charges</span><span className="font-bold">₹{detailOrder.deliveryCharge}</span></div>
                {Number(detailOrder.gstAmount || 0) > 0 && (
                  <div className="flex justify-between"><span>GST</span><span className="font-bold">₹{detailOrder.gstAmount}</span></div>
                )}
                <div className="flex justify-between text-lg font-extrabold text-red-600 pt-1 border-t border-dashed border-[#EAD8C8] dark:border-zinc-800">
                  <span>Final Total</span><span>₹{detailOrder.totalAmount}</span>
                </div>
              </div>
            </div>

            {/* Automatic Delivery Email Receipt Status */}
            {normalizeStatus(detailOrder.status) === 'Delivered' && (
              <div className="p-3.5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-extrabold">Delivery Receipt Email: </span>
                  <span
                    className={`font-extrabold ${
                      detailOrder.receiptEmail?.status === 'Sent'
                        ? 'text-emerald-600'
                        : detailOrder.receiptEmail?.status === 'Failed'
                        ? 'text-red-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {detailOrder.receiptEmail?.status || 'Not Sent'}
                  </span>
                  {detailOrder.receiptEmail?.sentAt && (
                    <span className="ml-2 text-zinc-500">({formatISTDateTime(detailOrder.receiptEmail.sentAt)})</span>
                  )}
                  {detailOrder.receiptEmail?.error && (
                    <p className="text-red-600 mt-0.5">{detailOrder.receiptEmail.error}</p>
                  )}
                </div>
                {detailOrder.receiptEmail?.status !== 'Sent' && (
                  <button
                    disabled={retryingReceiptId === detailOrder._id}
                    onClick={() => handleRetryReceipt(detailOrder._id)}
                    className="px-3 py-1.5 rounded-xl bg-red-600 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {retryingReceiptId === detailOrder._id ? 'Sending...' : 'Retry Receipt Email'}
                  </button>
                )}
              </div>
            )}

            {/* Full Status History with Admin Name & Exact IST Timestamp */}
            {detailOrder.statusHistory?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold uppercase text-[#785C50]">Order Status History</h4>
                <div className="space-y-1.5">
                  {detailOrder.statusHistory.map((h, i) => (
                    <div key={i} className="flex flex-wrap justify-between gap-2 text-xs p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900">
                      <div>
                        <span className="font-extrabold text-red-600">{h.status}</span>
                        {h.updatedByName && <span className="ml-2 font-bold text-[#2D1B14] dark:text-[#FACC15]">by {h.updatedByName}</span>}
                        {h.note && <span className="text-[#6B4F43] dark:text-zinc-400"> — {h.note}</span>}
                      </div>
                      <span className="text-zinc-500 font-semibold">{formatISTDateTime(h.updatedAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <PrintableOrderReceipt order={receiptOrder} onClose={() => setReceiptOrder(null)} />
      )}

      {/* Verify Payment Confirmation Dialog */}
      {verifyPayTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-emerald-500/50 shadow-2xl">
            <h3 className="text-xl font-extrabold text-emerald-600">Confirm UPI Payment Verification</h3>
            <div className="p-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 text-xs space-y-1">
              <div><strong>Order ID:</strong> {verifyPayTarget.orderNumber}</div>
              <div><strong>Customer:</strong> {verifyPayTarget.customerName}</div>
              <div><strong>Exact Amount:</strong> ₹{verifyPayTarget.totalAmount}</div>
              {verifyPayTarget.upiPaymentRef && <div><strong>Payment Ref:</strong> {verifyPayTarget.upiPaymentRef}</div>}
            </div>
            <label className="flex items-start gap-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={verifyConfirmChecked}
                onChange={(e) => setVerifyConfirmChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600"
              />
              <span>
                I have checked the actual transaction in the restaurant&apos;s UPI/bank account and confirmed that ₹{verifyPayTarget.totalAmount} has been received.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setVerifyPayTarget(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                disabled={!verifyConfirmChecked || payBusyId === verifyPayTarget._id}
                onClick={handleVerifyPayment}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {payBusyId === verifyPayTarget._id ? 'Verifying...' : 'Confirm & Mark Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Payment Reason Modal */}
      {rejectPayTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-red-500/40 shadow-2xl">
            <h3 className="text-xl font-extrabold text-red-600">Reject Payment • {rejectPayTarget.orderNumber}</h3>
            <p className="text-xs text-[#6B4F43] dark:text-zinc-300">
              Enter the rejection reason (customer will be notified and can upload a corrected screenshot).
            </p>
            <textarea
              rows={3}
              required
              value={rejectPayReason}
              onChange={(e) => setRejectPayReason(e.target.value)}
              placeholder="e.g. Payment not received in bank / Amount mismatch / Unclear screenshot"
              className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectPayTarget(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                disabled={!rejectPayReason.trim() || payBusyId === rejectPayTarget._id}
                onClick={handleRejectPayment}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {payBusyId === rejectPayTarget._id ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Screenshot Preview Modal with Zoom */}
      {screenshotModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-3xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold">
                {screenshotModal.order.orderNumber} &bull; ₹{screenshotModal.order.totalAmount} &bull; {screenshotModal.order.customerName}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:text-red-600"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-extrabold min-w-[44px] text-center">{Math.round(zoomLevel * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:text-red-600"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:text-red-600"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  onClick={() => downloadScreenshot(screenshotModal.order)}
                  className="px-3 py-1.5 rounded-xl bg-[#2D1B14] text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
                <button onClick={() => setScreenshotModal(null)} className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="max-h-[75vh] overflow-auto flex justify-center items-start bg-zinc-950 rounded-2xl p-3">
              <img
                src={screenshotModal.src}
                alt="Full Payment Screenshot"
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                className="max-h-[70vh] object-contain transition-transform duration-150"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
