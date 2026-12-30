import { useEffect, useMemo, useState } from 'react';
import {
  Gift,
  Search,
  CheckCircle2,
  XCircle,
  Trash2,
  Sparkles,
  Power,
  UserCheck,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDate } from '../utils/dateTime';

export default function AdminPersonalCoupons({ preselectedCustomer, onClearPreselected }) {
  const { addToast } = useSocket();

  const [customers, setCustomers] = useState([]);
  const [personalCoupons, setPersonalCoupons] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerAnalytics, setCustomerAnalytics] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');

  const todayStr = new Date().toISOString().split('T')[0];
  const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: 20,
    minOrderAmount: 500,
    maxDiscount: 200,
    validFrom: todayStr,
    validUntil: thirtyDaysLater,
    usageLimit: 1,
    isActive: true,
    allowStacking: false,
    adminNote: '',
  });
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    try {
      const [custRes, cpnRes] = await Promise.all([
        api.get('/admin/customers'),
        api.get('/coupons?scope=personal'),
      ]);
      setCustomers(Array.isArray(custRes.data) ? custRes.data : []);
      setPersonalCoupons(Array.isArray(cpnRes.data) ? cpnRes.data : []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (preselectedCustomer?._id) {
      handleSelectCustomer(preselectedCustomer);
      if (onClearPreselected) onClearPreselected();
    }
  }, [preselectedCustomer]);

  const handleSelectCustomer = async (cust) => {
    setSelectedCustomer(cust);
    setCustomerAnalytics(null);
    try {
      const { data } = await api.get(`/admin/customers/${cust._id}/analytics`);
      setCustomerAnalytics(data);
    } catch {
      setCustomerAnalytics(null);
    }
  };

  const matchedCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    return customers
      .filter(
        (c) =>
          (c.customerId || '').toLowerCase().includes(q) ||
          (c.name || '').toLowerCase().includes(q) ||
          (c.email || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [customers, customerSearch]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedCustomer?._id) {
      addToast('Select Customer', 'Please select a customer first.', 'error');
      return;
    }
    setCreating(true);
    try {
      await api.post('/coupons', {
        ...form,
        couponScope: 'personal',
        assignedTo: selectedCustomer._id,
        assignedCustomerId: selectedCustomer.customerId,
      });
      addToast(
        'Personal Coupon Issued',
        `Assigned to ${selectedCustomer.name} (${selectedCustomer.customerId}) and customer notified!`,
        'success'
      );
      setForm({
        ...form,
        code: '',
        adminNote: '',
      });
      await loadData();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to create personal coupon.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (coupon) => {
    try {
      await api.patch(`/coupons/${coupon._id}`, { isActive: !coupon.isActive });
      addToast('Updated', `${coupon.code} ${!coupon.isActive ? 'activated' : 'deactivated'}`, 'success');
      await loadData();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update coupon', 'error');
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete personal coupon ${coupon.code}?`)) return;
    try {
      await api.delete(`/coupons/${coupon._id}`);
      addToast('Deleted', `${coupon.code} removed`, 'success');
      await loadData();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to delete coupon', 'error');
    }
  };

  const filteredCoupons = useMemo(() => {
    if (statusFilter === 'All') return personalCoupons;
    return personalCoupons.filter((c) => c.computedStatus === statusFilter);
  }, [personalCoupons, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <Gift className="w-3.5 h-3.5" /> Private Customer Rewards
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Personalized Customer Coupons</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Issue private, customer-locked discount coupons visible only to the assigned customer
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs text-right">
          <div className="text-amber-200 font-bold">Total Issued</div>
          <div className="text-xl font-extrabold text-[#FACC15]">{personalCoupons.length}</div>
        </div>
      </div>

      {/* Creation Workspace */}
      <div className="grid lg:grid-cols-5 gap-6">
        {/* Left: Customer Search & Loyalty Snapshot */}
        <div className="lg:col-span-2 p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
          <h3 className="font-extrabold text-base flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-red-600" /> 1. Select Customer
          </h3>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
            <input
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search Customer ID (CE-CUST-...), name, email..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs outline-none"
            />
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {matchedCustomers.map((c) => {
              const isSelected = selectedCustomer?._id === c._id;
              return (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => handleSelectCustomer(c)}
                  className={`w-full text-left p-3 rounded-xl border text-xs transition-all ${
                    isSelected
                      ? 'border-red-600 bg-red-50 dark:bg-red-950/30'
                      : 'border-[#EAD8C8] dark:border-zinc-800 bg-[#FFF8F0] dark:bg-zinc-900 hover:border-red-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#2D1B14] dark:text-white truncate">{c.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] font-mono text-[10px] font-bold shrink-0">
                      {c.customerId || 'NO-ID'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 truncate mt-0.5">
                    {c.email} • {c.completedPaidOrders ?? 0} paid orders • ₹{c.totalAmountSpent ?? 0}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedCustomer && (
            <div className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#FACC15]/60 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-sm text-[#2D1B14] dark:text-white">{selectedCustomer.name}</span>
                <span className="font-mono font-extrabold text-red-600">{selectedCustomer.customerId}</span>
              </div>
              {customerAnalytics ? (
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div>
                    <strong>This Month:</strong> {customerAnalytics.monthlyStats.completedPaidOrders} paid (₹
                    {customerAnalytics.monthlyStats.amountSpent})
                  </div>
                  <div>
                    <strong>This Year:</strong> {customerAnalytics.yearlyStats.completedPaidOrders} paid (₹
                    {customerAnalytics.yearlyStats.amountSpent})
                  </div>
                  <div>
                    <strong>Lifetime Paid:</strong> ₹{customerAnalytics.overall.totalAmountSpent}
                  </div>
                  <div>
                    <strong>Frequency:</strong> {customerAnalytics.orderFrequency.ordersPerMonth}/mo
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">Loading customer order summary...</p>
              )}
            </div>
          )}
        </div>

        {/* Right: Coupon Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-3 p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm"
        >
          <h3 className="font-extrabold text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-600" /> 2. Configure Private Coupon
          </h3>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-zinc-500 block mb-1">
                Coupon Code (leave blank to auto-generate)
              </label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. SHAHIL20 or AUTO"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-mono uppercase font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Discount Type &amp; Value *</label>
              <div className="flex gap-2">
                <select
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                  className="px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                >
                  <option value="percentage">% Percentage</option>
                  <option value="flat">Flat ₹</option>
                </select>
                <input
                  required
                  type="number"
                  min={1}
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Minimum Order Value (₹)</label>
              <input
                required
                type="number"
                min={0}
                value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Maximum Discount Limit (₹)</label>
              <input
                required
                type="number"
                min={1}
                value={form.maxDiscount}
                onChange={(e) => setForm({ ...form, maxDiscount: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Start Date</label>
              <input
                required
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Expiry Date *</label>
              <input
                required
                type="date"
                value={form.validUntil}
                onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>

            <div>
              <label className="font-bold text-zinc-500 block mb-1">Max Usage Count</label>
              <input
                required
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              />
            </div>

            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
                Activate Coupon Immediately
              </label>
              <label className="flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allowStacking}
                  onChange={(e) => setForm({ ...form, allowStacking: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
                Allow Coupon Stacking
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-zinc-500 block mb-1">
                Internal Admin Note (Private — not shown to customer)
              </label>
              <textarea
                rows={2}
                value={form.adminNote}
                onChange={(e) => setForm({ ...form, adminNote: e.target.value })}
                placeholder="e.g. Loyalty reward for 5+ completed orders this month"
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating || !selectedCustomer}
            className="w-full py-3 rounded-xl btn-chilli text-xs font-extrabold uppercase tracking-wider disabled:opacity-50"
          >
            {creating
              ? 'Issuing Coupon & Notifying Customer...'
              : selectedCustomer
              ? `Assign Personal Coupon to ${selectedCustomer.customerId || selectedCustomer.name}`
              : 'Select a Customer First'}
          </button>
        </form>
      </div>

      {/* History of Issued Personal Coupons */}
      <div className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold text-base">Issued Personal Coupons History</h3>
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Active', 'Reserved', 'Used', 'Expired', 'Deactivated'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  statusFilter === st
                    ? 'bg-[#2D1B14] text-[#FACC15]'
                    : 'bg-[#FFF8F0] dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredCoupons.length === 0 ? (
          <p className="text-xs text-zinc-500 py-6 text-center">No personal coupons in this category.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {filteredCoupons.map((c) => {
              const statusColor =
                c.computedStatus === 'Active'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : c.computedStatus === 'Reserved'
                  ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                  : c.computedStatus === 'Used'
                  ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                  : c.computedStatus === 'Expired'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-red-500/15 text-red-700 dark:text-red-300';

              return (
                <div
                  key={c._id}
                  className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-base text-red-600">{c.code}</span>
                      <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${statusColor}`}>
                        {c.computedStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(c)}
                        title={c.isActive ? 'Deactivate' : 'Activate'}
                        className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 hover:text-red-600"
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        title="Delete"
                        className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="font-bold text-[#2D1B14] dark:text-white">
                    Assigned to: {c.assignedTo?.name || 'Customer'} ({c.assignedCustomerId || c.assignedTo?.customerId || 'N/A'})
                  </p>
                  <p className="text-[#6B4F43] dark:text-zinc-300">
                    Discount:{' '}
                    <strong>
                      {c.discountType === 'percentage' ? `${c.discountValue}% (max ₹${c.maxDiscount})` : `₹${c.discountValue}`}
                    </strong>{' '}
                    • Min Order: ₹{c.minOrderAmount} • Redeemed: {c.usedCount}/{c.usageLimit}
                    {(c.reservedCount || c.reservedBy?.length || 0) > 0 && (
                      <span className="ml-1.5 text-purple-600 dark:text-purple-300 font-bold">
                        • Reserved: {c.reservedCount ?? c.reservedBy.length}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Valid: {formatISTDate(c.validFrom)} → {formatISTDate(c.validUntil)}
                  </p>
                  {((c.reservedBy && c.reservedBy.length > 0) || (c.usedBy && c.usedBy.length > 0)) && (
                    <div className="pt-1 border-t border-[#EAD8C8] dark:border-zinc-800 space-y-0.5 text-[11px]">
                      {c.reservedBy?.map((r, i) => (
                        <div key={`res-${i}`} className="text-purple-700 dark:text-purple-300 font-semibold">
                          Reserved: {r.orderNumber || 'Order'} — ₹{r.discountApplied || 0}
                        </div>
                      ))}
                      {c.usedBy?.slice(-3).map((u, i) => (
                        <div key={`used-${i}`} className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          Redeemed: {u.orderNumber || 'Order'} — ₹{u.discountApplied || 0}
                        </div>
                      ))}
                    </div>
                  )}
                  {c.adminNote && (
                    <p className="text-[11px] italic text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-2.5 py-1 rounded-lg">
                      Note: {c.adminNote}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
