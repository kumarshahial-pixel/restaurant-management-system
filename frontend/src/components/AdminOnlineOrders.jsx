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
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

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
];

const normalizeStatus = (status) => {
  if (status === 'Pending' || status === 'Placed') return 'Order Placed';
  if (status === 'Ready' || status === 'Served') return 'Ready for Pickup';
  if (status === 'Completed') return 'Delivered';
  return status;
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
  const [dateFilter, setDateFilter] = useState('');
  const [detailOrder, setDetailOrder] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const stats = useMemo(() => {
    const counts = {
      newOrders: 0,
      confirmed: 0,
      preparing: 0,
      ready: 0,
      outForDelivery: 0,
      delivered: 0,
      cancelled: 0,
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
      if (s !== 'Cancelled') counts.totalSales += Number(o.totalAmount || 0);
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        const s = normalizeStatus(o.status);
        if (statusTab === 'COD Pending') {
          if (!(o.paymentMethod === 'COD' && o.paymentStatus === 'Pending')) return false;
        } else if (statusTab !== 'All' && s !== statusTab) {
          return false;
        }
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const match =
            o.orderNumber?.toLowerCase().includes(q) ||
            o.customerName?.toLowerCase().includes(q) ||
            o.customerPhone?.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (dateFilter) {
          const orderDate = new Date(o.createdAt).toISOString().split('T')[0];
          if (orderDate !== dateFilter) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [orders, statusTab, search, dateFilter]);

  const updateStatus = async (orderId, nextStatus, rejectionReason = '') => {
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, {
        status: nextStatus,
        ...(rejectionReason ? { rejectionReason } : {}),
      });
      addToast('Order Updated', `Status changed to ${nextStatus}`, 'success');
      if (onReload) await onReload();
    } catch (err) {
      addToast('Action Blocked', err.response?.data?.message || 'Could not update status', 'error');
    } finally {
      setUpdatingId(null);
      setRejectTarget(null);
      setRejectReason('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sound Control */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <BellRing className="w-3.5 h-3.5" /> Live Online Orders Desk
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Incoming Online Orders</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Real-time Razorpay-verified &amp; COD orders • Auto-refreshes via Socket.IO
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Search & Date Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID (CE-ORD-...), Customer Name, or Phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
        </div>
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-red-600 shrink-0" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold outline-none"
          />
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="px-2.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
            >
              Clear
            </button>
          )}
        </div>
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

            return (
              <div
                key={o._id}
                className={`p-5 rounded-3xl bg-white dark:bg-[#231510] border-2 transition-all space-y-4 shadow-sm ${
                  isNew
                    ? 'border-[#FACC15] ring-4 ring-[#FACC15]/25'
                    : 'border-[#EAD8C8] dark:border-zinc-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {isNew && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FACC15] text-[#2D1B14] text-[10px] font-extrabold uppercase animate-pulse">
                          NEW
                        </span>
                      )}
                      <span className="font-extrabold text-lg text-red-600">{o.orderNumber}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700">
                        {norm}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-zinc-100 dark:bg-zinc-800">
                        {o.orderType}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                      {new Date(o.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">₹{o.totalAmount}</p>
                    <div className="flex items-center justify-end gap-1.5 text-xs font-bold mt-0.5">
                      <span>{o.paymentMethod}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-extrabold ${
                          o.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : o.paymentStatus === 'Failed'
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
                    <div className="font-extrabold text-sm text-[#2D1B14] dark:text-white">{o.customerName}</div>
                    <div className="flex items-center gap-1.5 text-[#6B4F43] dark:text-zinc-300">
                      <Phone className="w-3.5 h-3.5 text-red-600" /> {o.customerPhone}
                    </div>
                    {o.customerEmail && (
                      <div className="flex items-center gap-1.5 text-[#6B4F43] dark:text-zinc-300">
                        <Mail className="w-3.5 h-3.5 text-red-600" /> {o.customerEmail}
                      </div>
                    )}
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

                {/* Action Buttons (Only Valid Transitions Shown) */}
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

                  <button
                    onClick={() => setDetailOrder(o)}
                    className="px-3.5 py-2 rounded-xl bg-[#2D1B14] text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> View Complete Details
                  </button>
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
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border-2 border-[#FACC15]/40 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAD8C8] dark:border-zinc-800 pb-3">
              <h3 className="text-xl font-extrabold text-red-600">{detailOrder.orderNumber} — Complete Details</h3>
              <button onClick={() => setDetailOrder(null)} className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1">
              <div><strong>Customer:</strong> {detailOrder.customerName} ({detailOrder.customerPhone})</div>
              <div><strong>Email:</strong> {detailOrder.customerEmail}</div>
              <div><strong>Payment:</strong> {detailOrder.paymentMethod} • {detailOrder.paymentStatus}</div>
              {detailOrder.razorpayOrderId && <div><strong>Razorpay Order ID:</strong> {detailOrder.razorpayOrderId}</div>}
              {detailOrder.razorpayPaymentId && <div><strong>Razorpay Payment ID:</strong> {detailOrder.razorpayPaymentId}</div>}
            </div>
            <div className="space-y-1.5 text-sm border-t border-b border-[#EAD8C8] dark:border-zinc-800 py-3">
              {detailOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.quantity}× {it.name}</span>
                  <span className="font-bold">₹{it.price * it.quantity}</span>
                </div>
              ))}
              <div className="pt-2 text-xs space-y-0.5">
                <div className="flex justify-between"><span>Subtotal</span><span>₹{detailOrder.subtotal}</span></div>
                <div className="flex justify-between"><span>Discount</span><span>-₹{detailOrder.discountAmount || 0}</span></div>
                <div className="flex justify-between"><span>Delivery</span><span>₹{detailOrder.deliveryCharge}</span></div>
                <div className="flex justify-between text-base font-extrabold text-red-600">
                  <span>Total</span><span>₹{detailOrder.totalAmount}</span>
                </div>
              </div>
            </div>
            {detailOrder.statusHistory?.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase text-[#785C50]">Status History</h4>
                {detailOrder.statusHistory.map((h, i) => (
                  <div key={i} className="flex justify-between text-xs p-2 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900">
                    <span><strong>{h.status}</strong> {h.note ? `— ${h.note}` : ''}</span>
                    <span className="text-zinc-500">{new Date(h.updatedAt).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
