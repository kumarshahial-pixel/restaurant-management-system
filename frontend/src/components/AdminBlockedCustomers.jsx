import { useEffect, useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck, Search, Ban, CheckCircle2, History, X } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDateTime } from '../utils/dateTime';

export default function AdminBlockedCustomers() {
  const { addToast } = useSocket();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // all | active | blocked
  const [loading, setLoading] = useState(true);
  const [blockModal, setBlockModal] = useState(null);
  const [blockReason, setBlockReason] = useState('');
  const [historyModal, setHistoryModal] = useState(null);
  const [submitting, setSubmitting] = useState(false);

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

  const counts = useMemo(() => {
    const blocked = customers.filter((c) => c.isBlocked).length;
    return { all: customers.length, blocked, active: customers.length - blocked };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (filterTab === 'blocked' && !c.isBlocked) return false;
      if (filterTab === 'active' && c.isBlocked) return false;
      if (q) {
        const hit =
          (c.customerId || '').toLowerCase().includes(q) ||
          (c.name || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [customers, filterTab, search]);

  const handleBlockSubmit = async (e) => {
    e.preventDefault();
    if (!blockModal) return;
    setSubmitting(true);
    try {
      await api.patch(`/admin/customers/${blockModal._id}/block`, {
        reason: blockReason.trim() || 'Blocked by Admin',
      });
      addToast('Customer Blocked', `${blockModal.name} access has been restricted.`, 'info');
      setBlockModal(null);
      setBlockReason('');
      await loadCustomers();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to block customer.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnblock = async (cust) => {
    if (!window.confirm(`Unblock customer "${cust.name}" (${cust.customerId || cust.email})?`)) return;
    try {
      await api.patch(`/admin/customers/${cust._id}/unblock`, { reason: 'Unblocked by Admin' });
      addToast('Customer Unblocked', `${cust.name} access restored.`, 'success');
      await loadCustomers();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to unblock customer.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <ShieldAlert className="w-3.5 h-3.5" /> User Access Management
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Blocked Customers &amp; Access Control</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Block or unblock customer accounts while preserving all historical orders and payment records
          </p>
        </div>
        <div className="flex gap-3 text-xs">
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-right">
            <div className="text-amber-200 font-bold">Active</div>
            <div className="text-xl font-extrabold text-emerald-300">{counts.active}</div>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-right">
            <div className="text-amber-200 font-bold">Blocked</div>
            <div className="text-xl font-extrabold text-[#FACC15]">{counts.blocked}</div>
          </div>
        </div>
      </div>

      {/* Search & Filter Tabs */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer ID (CE-CUST-...), name, email, or phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'active', label: `Active (${counts.active})` },
            { id: 'blocked', label: `Blocked (${counts.blocked})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold ${
                filterTab === t.id
                  ? 'bg-[#B91C1C] text-[#FACC15]'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers List */}
      {loading ? (
        <p className="text-xs text-zinc-500 text-center py-8">Loading customers...</p>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No customers match the selected filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <div
              key={c._id}
              className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs ${
                c.isBlocked
                  ? 'bg-red-50/60 dark:bg-red-950/20 border-red-300 dark:border-red-900'
                  : 'bg-white dark:bg-[#231510] border-[#EAD8C8] dark:border-zinc-800'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-sm text-[#2D1B14] dark:text-white">{c.name}</span>
                  {c.customerId && (
                    <span className="px-2 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] font-mono text-[10px] font-bold">
                      {c.customerId}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                      c.isBlocked
                        ? 'bg-red-600 text-white'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {c.isBlocked ? <Ban className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                    {c.isBlocked ? 'Blocked' : 'Active'}
                  </span>
                </div>
                <p className="text-zinc-500">
                  {c.email} • {c.phone || 'No phone'} • {c.totalOrders ?? 0} Orders (₹{c.totalAmountSpent ?? 0} spent)
                </p>
                {c.isBlocked && (
                  <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">
                    Blocked on {formatISTDateTime(c.blockedAt)} by {c.blockedByName || 'Admin'} — Reason: {c.blockReason || 'N/A'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {Array.isArray(c.blockHistory) && c.blockHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryModal(c)}
                    className="px-3 py-2 rounded-xl bg-[#2D1B14] text-[#FACC15] font-extrabold inline-flex items-center gap-1"
                  >
                    <History className="w-3.5 h-3.5" /> History ({c.blockHistory.length})
                  </button>
                )}
                {c.isBlocked ? (
                  <button
                    type="button"
                    onClick={() => handleUnblock(c)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Unblock Customer
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBlockModal(c);
                      setBlockReason('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" /> Block Customer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Block Modal */}
      {blockModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleBlockSubmit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-red-600">Block Customer Account</h3>
              <button type="button" onClick={() => setBlockModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-zinc-500">
              Blocking <strong>{blockModal.name}</strong> ({blockModal.customerId || blockModal.email}) will prevent login, new orders, and coupon redemption. Historical orders and payments are preserved.
            </p>
            <div>
              <label className="font-bold text-zinc-500 block mb-1">Block Reason *</label>
              <textarea
                required
                rows={3}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="e.g. Repeated fake COD orders / abusive behavior"
                className="w-full p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBlockModal(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold">
                {submitting ? 'Blocking...' : 'Confirm Block'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" onClick={() => setHistoryModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Access History: {historyModal.name}</h3>
              <button type="button" onClick={() => setHistoryModal(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {[...(historyModal.blockHistory || [])].reverse().map((h, i) => (
                <div key={i} className="p-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className={`font-extrabold ${h.action === 'Blocked' ? 'text-red-600' : 'text-emerald-600'}`}>
                      {h.action}
                    </span>
                    <span className="text-[10px] text-zinc-500">{formatISTDateTime(h.at)}</span>
                  </div>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">{h.reason}</p>
                  <p className="text-[10px] text-zinc-400">By: {h.byName || 'Admin'}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
