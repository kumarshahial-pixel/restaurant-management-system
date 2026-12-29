import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Eye,
  Download,
  Printer,
  ShieldCheck,
  Clock,
  Calendar,
  X,
  Maximize2,
  BellRing,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import PrintableOrderReceipt from './PrintableOrderReceipt';
import { formatISTDateTime, resolveMediaUrl } from '../utils/dateTime';

const FILTERS = ['All', 'Pending Verification', 'Paid', 'Rejected'];

export default function AdminQrVerification({ onReloadParent }) {
  const { socket, addToast } = useSocket();
  const [qrOrders, setQrOrders] = useState([]);
  const [stats, setStats] = useState({
    pendingCount: 0,
    verifiedCount: 0,
    rejectedCount: 0,
    totalAmount: 0,
    verifiedAmount: 0,
  });
  const [restaurantUpiId, setRestaurantUpiId] = useState('');
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [screenshotModal, setScreenshotModal] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [detailOrder, setDetailOrder] = useState(null);
  const [printOrder, setPrintOrder] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadQrPayments = async () => {
    try {
      const { data } = await api.get('/admin/qr-payments');
      setQrOrders(data.orders || []);
      setStats(data.stats || {});
      setRestaurantUpiId(data.restaurantUpiId || '');
    } catch {
      addToast('Error', 'Could not load QR payment submissions.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQrPayments();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadQrPayments();
    socket.on('payment:new', refresh);
    socket.on('order:updated', refresh);
    return () => {
      socket.off('payment:new', refresh);
      socket.off('order:updated', refresh);
    };
  }, [socket]);

  const filtered = useMemo(() => {
    return qrOrders.filter((o) => {
      if (filter !== 'All' && o.paymentStatus !== filter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          o.orderNumber?.toLowerCase().includes(q) ||
          o.customerName?.toLowerCase().includes(q) ||
          o.customerPhone?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [qrOrders, filter, search]);

  const handleVerify = async () => {
    if (!verifyTarget || !confirmChecked) return;
    setBusyId(verifyTarget._id);
    try {
      await api.post(`/admin/qr-payments/${verifyTarget._id}/verify`, {
        confirmedActualTransaction: true,
      });
      addToast('Payment Verified', `${verifyTarget.orderNumber} marked as Paid.`, 'success');
      setVerifyTarget(null);
      setConfirmChecked(false);
      await loadQrPayments();
      if (onReloadParent) await onReloadParent();
    } catch (err) {
      addToast('Verification Failed', err.response?.data?.message || 'Could not verify payment.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) return;
    setBusyId(rejectTarget._id);
    try {
      await api.post(`/admin/qr-payments/${rejectTarget._id}/reject`, {
        reason: rejectReason.trim(),
      });
      addToast('Payment Rejected', `${rejectTarget.orderNumber} marked as Rejected.`, 'info');
      setRejectTarget(null);
      setRejectReason('');
      await loadQrPayments();
      if (onReloadParent) await onReloadParent();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not reject payment.', 'error');
    } finally {
      setBusyId(null);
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
      {/* Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <ShieldCheck className="w-3.5 h-3.5" /> Manual Bank / UPI Verification
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">QR Payment Verification</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Verify actual UPI transactions in Chilli Express&apos;s bank account before marking any order Paid
          </p>
        </div>
        {stats.pendingCount > 0 && (
          <div className="px-4 py-2.5 rounded-2xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold flex items-center gap-2 shadow">
            <BellRing className="w-4 h-4 animate-bounce" />
            {stats.pendingCount} Payment{stats.pendingCount === 1 ? '' : 's'} Pending Verification
          </div>
        )}
      </div>

      {/* Dashboard Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-xs">
          <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Pending QR Payments</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{stats.pendingCount}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-xs">
          <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Verified Payments</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.verifiedCount}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-xs">
          <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Rejected Payments</p>
          <p className="text-2xl font-extrabold text-red-600 mt-1">{stats.rejectedCount}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-xs">
          <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">Total QR Payment Amount</p>
          <p className="text-2xl font-extrabold text-[#B91C1C] mt-1">₹{stats.totalAmount}</p>
          <p className="text-[11px] text-emerald-600 font-bold">Verified: ₹{stats.verifiedAmount}</p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Order ID, Customer Name, or Phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                filter === f
                  ? 'bg-[#B91C1C] text-white shadow'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Payment List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-[#6B4F43]">Loading QR payments...</div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-sm text-[#6B4F43]">
          No QR payment submissions match your filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const isPending = o.paymentStatus === 'Pending Verification';
            const isPaid = o.paymentStatus === 'Paid';
            const isRejected = o.paymentStatus === 'Rejected';
            const screenshotSrc = resolveMediaUrl(o.paymentScreenshot);

            return (
              <div
                key={o._id}
                className={`p-5 rounded-3xl bg-white dark:bg-[#231510] border-2 shadow-sm space-y-4 ${
                  isPending
                    ? 'border-amber-400'
                    : isPaid
                    ? 'border-emerald-500/40'
                    : 'border-red-400/50'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-lg text-red-600">{o.orderNumber}</span>
                      <span className="font-extrabold text-base text-[#2D1B14] dark:text-[#FACC15]">| ₹{o.totalAmount}</span>
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-extrabold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-700'
                            : isRejected
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-[#6B4F43] dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-red-600" />
                        Order: {formatISTDateTime(o.createdAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-red-600" />
                        Submitted: {formatISTDateTime(o.paymentSubmittedAt || o.createdAt)}
                      </span>
                    </div>
                  </div>

                  {screenshotSrc && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setZoomLevel(1);
                          setScreenshotModal({ src: screenshotSrc, order: o });
                        }}
                        className="group relative w-16 h-16 rounded-xl overflow-hidden border-2 border-[#EAD8C8] hover:border-red-600"
                        title="Click for Full-Size Preview"
                      >
                        <img src={screenshotSrc} alt="UPI Screenshot" className="w-full h-full object-cover" />
                        <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                          <Maximize2 className="w-4 h-4" />
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Details Grid */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs">
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm text-[#2D1B14] dark:text-white">{o.customerName}</div>
                    <div><strong>Phone:</strong> {o.customerPhone}</div>
                    <div><strong>Email:</strong> {o.customerEmail || 'N/A'}</div>
                  </div>
                  <div className="space-y-1">
                    <div><strong>Restaurant UPI ID:</strong> {restaurantUpiId || 'Configured in Settings'}</div>
                    <div><strong>Order Status:</strong> {o.status}</div>
                    <div><strong>Order Type:</strong> {o.orderType}</div>
                  </div>
                  <div className="space-y-1">
                    {o.paymentVerification?.verifiedByName && (
                      <div>
                        <strong>Action By:</strong> {o.paymentVerification.verifiedByName}
                      </div>
                    )}
                    {o.paymentVerification?.verifiedAt && (
                      <div>
                        <strong>Action At:</strong> {formatISTDateTime(o.paymentVerification.verifiedAt)}
                      </div>
                    )}
                    {o.paymentVerification?.rejectionReason && (
                      <div className="text-red-600 font-bold">
                        <strong>Rejection Reason:</strong> {o.paymentVerification.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800">
                  <div className="flex flex-wrap gap-2">
                    {!isPaid && (
                      <button
                        disabled={busyId === o._id}
                        onClick={() => {
                          setVerifyTarget(o);
                          setConfirmChecked(false);
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Verify Payment
                      </button>
                    )}
                    {!isPaid && !isRejected && (
                      <button
                        disabled={busyId === o._id}
                        onClick={() => {
                          setRejectTarget(o);
                          setRejectReason('');
                        }}
                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" /> Reject Payment
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {screenshotSrc && (
                      <>
                        <button
                          onClick={() => {
                            setZoomLevel(1);
                            setScreenshotModal({ src: screenshotSrc, order: o });
                          }}
                          className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-red-600" /> View Screenshot
                        </button>
                        <button
                          onClick={() => downloadScreenshot(o)}
                          className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5 text-red-600" /> Download Screenshot
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setDetailOrder(o)}
                      className="px-3 py-2 rounded-xl bg-[#2D1B14] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Order
                    </button>
                    <button
                      onClick={() => setPrintOrder(o)}
                      className="px-3 py-2 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print Payment Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Verify Confirmation Dialog */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-emerald-500/50 shadow-2xl">
            <h3 className="text-xl font-extrabold text-emerald-600">Confirm Payment Verification</h3>
            <div className="p-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 text-xs space-y-1">
              <div><strong>Order ID:</strong> {verifyTarget.orderNumber}</div>
              <div><strong>Customer:</strong> {verifyTarget.customerName}</div>
              <div><strong>Amount:</strong> ₹{verifyTarget.totalAmount}</div>
            </div>
            <label className="flex items-start gap-2.5 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600"
              />
              <span>
                I have checked the actual transaction in the restaurant&apos;s UPI/bank account and confirmed that the payment has been received.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setVerifyTarget(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                disabled={!confirmChecked || busyId === verifyTarget._id}
                onClick={handleVerify}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {busyId === verifyTarget._id ? 'Verifying...' : 'Confirm & Mark Paid'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-red-500/40 shadow-2xl">
            <h3 className="text-xl font-extrabold text-red-600">Reject QR Payment • {rejectTarget.orderNumber}</h3>
            <p className="text-xs text-[#6B4F43] dark:text-zinc-300">
              Enter the rejection reason (customer will see this and can upload a corrected payment screenshot).
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. UTR not found in bank statement / Amount mismatch / Blurry screenshot"
              className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                disabled={!rejectReason.trim() || busyId === rejectTarget._id}
                onClick={handleReject}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-extrabold disabled:opacity-50"
              >
                {busyId === rejectTarget._id ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Screenshot Preview Modal with Zoom Controls */}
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

      {/* Complete Order Quick Modal */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 border-2 border-[#FACC15]/40 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAD8C8] dark:border-zinc-800 pb-3">
              <h3 className="text-xl font-extrabold text-red-600">{detailOrder.orderNumber} — Order Summary</h3>
              <button onClick={() => setDetailOrder(null)} className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1">
              <div><strong>Customer:</strong> {detailOrder.customerName} ({detailOrder.customerPhone})</div>
              <div><strong>Email:</strong> {detailOrder.customerEmail}</div>
              <div><strong>Placed:</strong> {formatISTDateTime(detailOrder.createdAt)}</div>
              <div><strong>Order Status:</strong> {detailOrder.status}</div>
              <div><strong>Payment Status:</strong> {detailOrder.paymentStatus}</div>
            </div>
            <div className="space-y-1.5 text-sm border-t border-b border-[#EAD8C8] dark:border-zinc-800 py-3">
              {detailOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.quantity}× {it.name}</span>
                  <span className="font-bold">₹{it.price * it.quantity}</span>
                </div>
              ))}
              <div className="flex justify-between text-base font-extrabold text-red-600 pt-2">
                <span>Total</span><span>₹{detailOrder.totalAmount}</span>
              </div>
            </div>
            {detailOrder.paymentVerification?.history?.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-xs font-extrabold uppercase text-[#785C50]">Verification History</h4>
                {detailOrder.paymentVerification.history.map((h, i) => (
                  <div key={i} className="flex justify-between text-xs p-2 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900">
                    <span><strong>{h.action}</strong> by {h.byName || 'System'} {h.reason ? `— ${h.reason}` : ''}</span>
                    <span className="text-zinc-500">{formatISTDateTime(h.at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {printOrder && (
        <PrintableOrderReceipt order={printOrder} onClose={() => setPrintOrder(null)} />
      )}
    </div>
  );
}
