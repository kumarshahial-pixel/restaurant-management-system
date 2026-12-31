import { useMemo, useState } from 'react';
import {
  CreditCard,
  Search,
  CheckCircle2,
  XCircle,
  Banknote,
  QrCode,
  RotateCcw,
  Calendar,
  Eye,
  X,
  IndianRupee,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDateTime, getISTDateKey, resolveMediaUrl } from '../utils/dateTime';

const STATUS_FILTERS = [
  'All Payments',
  'UPI',
  'COD',
  'Paid',
  'Pending',
  'Pending Verification',
  'Rejected',
  'Refunded',
];

const DATE_FILTERS = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: 'Today' },
  { id: 'thisWeek', label: 'This Week' },
  { id: 'thisMonth', label: 'This Month' },
  { id: 'custom', label: 'Custom Date Range' },
];

const shiftISTKey = (baseKey, daysDelta) => {
  const [y, m, d] = baseKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + daysDelta)).toISOString().split('T')[0];
};

const getISTWeekday = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

const statusBadge = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'Pending Verification':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'Pending':
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
    case 'Rejected':
    case 'Failed':
      return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
    case 'Refunded':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30';
    default:
      return 'bg-zinc-500/15 text-zinc-600 border-zinc-500/30';
  }
};

export default function AdminPaymentManagement({ payments = [], onRefresh }) {
  const { addToast } = useSocket();
  const [filterTab, setFilterTab] = useState('All Payments');
  const [dateFilter, setDateFilter] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [notesModal, setNotesModal] = useState(null);
  const [notesText, setNotesText] = useState('');
  const [refundModal, setRefundModal] = useState(null);
  const [refundForm, setRefundForm] = useState({ action: 'request', amount: '', reason: '', manualReference: '' });

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    if (!notesModal) return;
    setBusyId(notesModal.orderId);
    try {
      await api.patch(`/admin/payments/${notesModal.paymentId || notesModal.orderId}/notes`, { notes: notesText });
      addToast('Saved', 'Internal verification notes saved.', 'success');
      setNotesModal(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to save notes.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitRefund = async (e) => {
    e.preventDefault();
    if (!refundModal) return;
    setBusyId(refundModal.orderId);
    try {
      const { data } = await api.post(`/admin/payments/${refundModal.paymentId || refundModal.orderId}/refund`, {
        action: refundForm.action,
        amount: Number(refundForm.amount || refundModal.amount),
        reason: refundForm.reason,
        manualReference: refundForm.manualReference,
      });
      addToast('Refund Updated', data.message || 'Refund workflow updated.', 'success');
      setRefundModal(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Refund action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const nowKey = getISTDateKey(new Date());
    const weekday = getISTWeekday(nowKey);
    const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
    const weekStart = shiftISTKey(nowKey, mondayOffset);
    const monthPrefix = nowKey.slice(0, 7);
    const q = search.trim().toLowerCase();

    return payments.filter((p) => {
      if (filterTab === 'UPI' && !['UPI', 'QR'].includes(p.paymentMethod)) return false;
      else if (filterTab === 'COD' && p.paymentMethod !== 'COD') return false;
      else if (
        ['Paid', 'Pending', 'Pending Verification', 'Rejected', 'Refunded'].includes(filterTab) &&
        p.paymentStatus !== filterTab
      ) {
        return false;
      }

      if (dateFilter !== 'all') {
        const key = getISTDateKey(p.paymentDate || p.createdAt);
        if (!key) return false;
        if (dateFilter === 'today' && key !== nowKey) return false;
        if (dateFilter === 'thisWeek' && (key < weekStart || key > nowKey)) return false;
        if (dateFilter === 'thisMonth' && !key.startsWith(monthPrefix)) return false;
        if (dateFilter === 'custom') {
          if (customStart && key < customStart) return false;
          if (customEnd && key > customEnd) return false;
        }
      }

      if (q) {
        const hit =
          (p.orderNumber || '').toLowerCase().includes(q) ||
          (p.customerName || '').toLowerCase().includes(q) ||
          (p.customerPhone || '').toLowerCase().includes(q) ||
          (p.customerEmail || '').toLowerCase().includes(q) ||
          (p.customerId || '').toLowerCase().includes(q) ||
          (p.transactionRef || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [payments, filterTab, dateFilter, customStart, customEnd, search]);

  const summary = useMemo(() => {
    const collected = filtered
      .filter((p) => p.paymentStatus === 'Paid' && p.orderStatus !== 'Cancelled')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const pendingVerify = filtered.filter((p) => p.paymentStatus === 'Pending Verification').length;
    const codPending = filtered.filter(
      (p) => p.paymentMethod === 'COD' && p.paymentStatus === 'Pending' && p.orderStatus !== 'Cancelled'
    ).length;
    const refunded = filtered
      .filter((p) => p.paymentStatus === 'Refunded')
      .reduce((s, p) => s + Number(p.refundAmount || p.amount || 0), 0);
    return { count: filtered.length, collected, pendingVerify, codPending, refunded };
  }, [filtered]);

  const handleVerifyUpi = async (p) => {
    if (
      !window.confirm(
        `Confirm you have verified ₹${p.amount} for ${p.orderNumber} in the restaurant bank/UPI account?`
      )
    ) {
      return;
    }
    setBusyId(p.orderId);
    try {
      await api.post(`/admin/qr-payments/${p.orderId}/verify`, {
        confirmedActualTransaction: true,
      });
      addToast('Payment Verified', `${p.orderNumber} marked as Paid.`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Verification failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectUpi = async (e) => {
    e.preventDefault();
    if (!rejectModal) return;
    if (!rejectReason.trim()) {
      addToast('Reason Required', 'Please enter a rejection reason.', 'error');
      return;
    }
    setBusyId(rejectModal.orderId);
    try {
      await api.post(`/admin/qr-payments/${rejectModal.orderId}/reject`, { reason: rejectReason.trim() });
      addToast('Payment Rejected', `${rejectModal.orderNumber} rejected and customer notified.`, 'info');
      setRejectModal(null);
      setRejectReason('');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Rejection failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCollectCod = async (p) => {
    if (!window.confirm(`Mark COD payment ₹${p.amount} for ${p.orderNumber} as collected?`)) return;
    setBusyId(p.orderId);
    try {
      await api.post(`/admin/payments/cod/${p.orderId}/collect`);
      addToast('COD Collected', `${p.orderNumber} COD ₹${p.amount} marked Paid.`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to mark COD collected.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (p) => {
    if (!window.confirm(`Refund ₹${p.amount} for ${p.orderNumber}?`)) return;
    setBusyId(p.orderId);
    try {
      await api.post(`/admin/payments/${p.paymentId || p.orderId}/refund`);
      addToast('Refunded', `${p.orderNumber} marked as Refunded.`, 'info');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Refund failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <CreditCard className="w-3.5 h-3.5" /> Unified Payment Ledger
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Payment Management</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Verify UPI/QR payments, record COD collections, track refunds, and audit transaction history (IST)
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Filtered Transactions</p>
          <p className="text-2xl font-extrabold mt-0.5">{summary.count}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
            <IndianRupee className="w-3 h-3 text-emerald-600" /> Net Collected (Paid)
          </p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-0.5">
            ₹{summary.collected.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Pending UPI / COD</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-0.5">
            {summary.pendingVerify} UPI • {summary.codPending} COD
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800">
          <p className="text-[11px] font-bold text-zinc-500">Refunded</p>
          <p className="text-2xl font-extrabold text-purple-600 mt-0.5">
            ₹{summary.refunded.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, customer name, phone, email, or payment ref..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
            />
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <Calendar className="w-4 h-4 text-[#FACC15] shrink-0" />
            <select
              aria-label="Payment Date Filter"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="admin-select px-3 py-2 rounded-xl border font-bold"
            >
              {DATE_FILTERS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterTab(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                filterTab === st
                  ? 'bg-[#B91C1C] text-[#FACC15]'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {dateFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EAD8C8] dark:border-zinc-800 text-xs">
            <label className="font-bold flex items-center gap-2">
              Start Date:
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="admin-date px-3 py-1.5 rounded-xl border font-bold"
              />
            </label>
            <label className="font-bold flex items-center gap-2">
              End Date:
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="admin-date px-3 py-1.5 rounded-xl border font-bold"
              />
            </label>
          </div>
        )}
      </div>

      {/* Payments List */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No payments match your filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const isUpi = ['UPI', 'QR'].includes(p.paymentMethod);
            return (
              <div
                key={p.orderId}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs shadow-sm"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-base text-red-600">{p.orderNumber}</span>
                    <span className="font-extrabold text-sm text-[#2D1B14] dark:text-white">
                      ₹{Number(p.amount).toLocaleString('en-IN')}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] text-[10px] font-extrabold inline-flex items-center gap-1">
                      {isUpi ? <QrCode className="w-3 h-3" /> : <Banknote className="w-3 h-3" />}
                      {p.paymentMethod}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${statusBadge(p.paymentStatus)}`}>
                      {p.paymentStatus}
                    </span>
                    {p.refundStatus && p.refundStatus !== 'None' && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.refundStatus === 'Completed'
                          ? 'bg-purple-600 text-white'
                          : p.refundStatus === 'Requested'
                          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                          : 'bg-zinc-500/20 text-zinc-600'
                      }`}>
                        {p.refundMethod || 'Refund'}: {p.refundStatus} {p.refundId ? `(${p.refundId})` : ''}
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-[#2D1B14] dark:text-zinc-200">
                    {p.customerName} • <span className="font-mono">{p.customerPhone}</span>
                    {p.transactionRef && (
                      <span className="ml-2 font-mono text-[11px] text-amber-600 dark:text-[#FACC15]">
                        Ref: {p.transactionRef}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Payment Time: {formatISTDateTime(p.paymentDate)} IST
                    {p.verifiedAt && (
                      <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-semibold">
                        • Verified/Collected: {formatISTDateTime(p.verifiedAt)} IST
                        {p.verifiedByName ? ` (${p.verifiedByName})` : ''}
                      </span>
                    )}
                  </p>
                  {p.rejectionReason && (
                    <p className="text-[11px] text-red-600 font-semibold">Rejection Reason: {p.rejectionReason}</p>
                  )}
                  {p.verificationNotes && (
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">Internal Note: {p.verificationNotes}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {p.paymentScreenshot && (
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(resolveMediaUrl(p.paymentScreenshot))}
                      className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold inline-flex items-center gap-1 hover:border-red-500"
                    >
                      <Eye className="w-3.5 h-3.5 text-red-600" /> Screenshot
                    </button>
                  )}

                  {isUpi && p.paymentStatus === 'Pending Verification' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === p.orderId}
                        onClick={() => handleVerifyUpi(p)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify Paid
                      </button>
                      <button
                        type="button"
                        disabled={busyId === p.orderId}
                        onClick={() => {
                          setRejectModal(p);
                          setRejectReason('');
                        }}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}

                  {p.paymentMethod === 'COD' && p.paymentStatus === 'Pending' && p.orderStatus !== 'Cancelled' && (
                    <button
                      type="button"
                      disabled={busyId === p.orderId}
                      onClick={() => handleCollectCod(p)}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <Banknote className="w-3.5 h-3.5" /> Mark COD Collected
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setNotesModal(p);
                      setNotesText(p.verificationNotes || '');
                    }}
                    className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold hover:border-blue-500"
                  >
                    Notes
                  </button>

                  {p.paymentStatus === 'Paid' && p.refundStatus !== 'Completed' && (
                    <button
                      type="button"
                      disabled={busyId === p.orderId}
                      onClick={() => {
                        setRefundModal(p);
                        setRefundForm({
                          action: p.refundStatus === 'Requested' ? 'complete' : 'request',
                          amount: String(p.amount || ''),
                          reason: p.refundReason || '',
                          manualReference: '',
                        });
                      }}
                      className="px-3 py-2 rounded-xl bg-purple-600/15 text-purple-700 dark:text-purple-300 hover:bg-purple-600 hover:text-white font-extrabold disabled:opacity-50"
                    >
                      {p.refundStatus === 'Requested' ? 'Process Refund' : 'Refund'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectUpi}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-red-600">Reject Payment: {rejectModal.orderNumber}</h3>
              <button type="button" onClick={() => setRejectModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="font-bold text-zinc-500 block mb-1">Rejection Reason (sent to customer) *</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Transaction reference not received / amount mismatch"
                className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRejectModal(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={busyId === rejectModal.orderId} className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold">
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Screenshot Preview Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPreviewUrl('')}>
          <div className="relative max-w-lg w-full bg-white dark:bg-zinc-900 rounded-3xl p-4" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setPreviewUrl('')} className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white">
              <X className="w-4 h-4" />
            </button>
            <img src={previewUrl} alt="Payment Screenshot" className="w-full max-h-[75vh] object-contain rounded-2xl" />
          </div>
        </div>
      )}

      {/* Internal Notes Modal */}
      {notesModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setNotesModal(null)}>
          <form
            onSubmit={handleSaveNotes}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Internal Notes: {notesModal.orderNumber}</h3>
              <button type="button" onClick={() => setNotesModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              rows={4}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Add internal bank/UTR verification notes..."
              className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNotesModal(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">Cancel</button>
              <button type="submit" disabled={busyId === notesModal.orderId} className="px-5 py-2 rounded-xl btn-chilli font-extrabold">Save Notes</button>
            </div>
          </form>
        </div>
      )}

      {/* Refund Workflow Modal */}
      {refundModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setRefundModal(null)}>
          <form
            onSubmit={handleSubmitRefund}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-purple-600">
                Refund Workflow: {refundModal.orderNumber}
              </h3>
              <button type="button" onClick={() => setRefundModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
              <p><strong>Payment Method:</strong> {refundModal.paymentMethod}</p>
              <p><strong>Refund Channel:</strong> {refundModal.paymentMethod === 'Razorpay' ? 'Razorpay Gateway Refund API' : ['UPI', 'QR'].includes(refundModal.paymentMethod) ? 'Manual UPI Refund' : 'Cash Refund'}</p>
              <p><strong>Current Refund Status:</strong> {refundModal.refundStatus || 'None'}</p>
            </div>
            <div>
              <label className="font-bold text-zinc-500 block mb-1">Action</label>
              <select
                value={refundForm.action}
                onChange={(e) => setRefundForm({ ...refundForm, action: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              >
                <option value="request">Record Refund Request (Pending Processing)</option>
                <option value="complete">Process &amp; Mark Refund Completed</option>
                {refundModal.refundStatus === 'Requested' && <option value="reject">Reject Refund Request</option>}
              </select>
            </div>
            <div>
              <label className="font-bold text-zinc-500 block mb-1">Refund Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                max={refundModal.amount}
                value={refundForm.amount}
                onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-zinc-500 block mb-1">Reason / Notes</label>
              <input
                value={refundForm.reason}
                onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                placeholder="Reason for refund"
                className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>
            {refundForm.action === 'complete' && refundModal.paymentMethod !== 'Razorpay' && (
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Manual UPI / Cash Reference ID</label>
                <input
                  value={refundForm.manualReference}
                  onChange={(e) => setRefundForm({ ...refundForm, manualReference: e.target.value })}
                  placeholder="e.g. UTR / Bank Ref (after transferring)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRefundModal(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">Cancel</button>
              <button type="submit" disabled={busyId === refundModal.orderId} className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold">
                Submit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
