import { useEffect, useMemo, useState } from 'react';
import { Tag, Plus, Pencil, Power, Trash2, X } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDate } from '../utils/dateTime';

export default function AdminCommonCoupons() {
  const { addToast } = useSocket();
  const [coupons, setCoupons] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const ninetyDaysLater = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [form, setForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage',
    discountValue: 15,
    minOrderAmount: 299,
    maxDiscount: 250,
    validFrom: todayStr,
    validUntil: ninetyDaysLater,
    usageLimit: 100,
    perUserLimit: 1,
    isActive: true,
    allowStacking: false,
  });

  const loadCoupons = async () => {
    try {
      const { data } = await api.get('/coupons?scope=public');
      setCoupons(Array.isArray(data) ? data : []);
    } catch {
      setCoupons([]);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/coupons', { ...form, couponScope: 'public' });
      addToast('Common Coupon Created', `${form.code.toUpperCase()} is now live.`, 'success');
      setForm({
        ...form,
        code: '',
        description: '',
      });
      await loadCoupons();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to create coupon.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.patch(`/coupons/${editing._id}`, {
        code: editing.code,
        description: editing.description,
        discountType: editing.discountType,
        discountValue: Number(editing.discountValue),
        minOrderAmount: Number(editing.minOrderAmount),
        maxDiscount: Number(editing.maxDiscount),
        validFrom: editing.validFrom,
        validUntil: editing.validUntil,
        usageLimit: Number(editing.usageLimit),
        perUserLimit: Number(editing.perUserLimit),
        isActive: editing.isActive,
        allowStacking: editing.allowStacking,
      });
      addToast('Saved', `${editing.code} updated!`, 'success');
      setEditing(null);
      await loadCoupons();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update coupon.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c) => {
    try {
      await api.patch(`/coupons/${c._id}`, { isActive: !c.isActive });
      addToast('Updated', `${c.code} ${!c.isActive ? 'activated' : 'deactivated'}`, 'success');
      await loadCoupons();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update coupon.', 'error');
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Delete common coupon ${c.code}?`)) return;
    try {
      await api.delete(`/coupons/${c._id}`);
      addToast('Deleted', `${c.code} deleted`, 'success');
      await loadCoupons();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to delete coupon.', 'error');
    }
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return coupons;
    return coupons.filter((c) => c.computedStatus === statusFilter);
  }, [coupons, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <Tag className="w-3.5 h-3.5" /> Storewide Promotions
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Common Coupons &amp; Offers</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Create and manage storewide coupons available to all eligible customers
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs text-right">
          <div className="text-amber-200 font-bold">Total Common Coupons</div>
          <div className="text-xl font-extrabold text-[#FACC15]">{coupons.length}</div>
        </div>
      </div>

      {/* Create Common Coupon */}
      <form
        onSubmit={handleCreate}
        className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm"
      >
        <h3 className="font-extrabold text-base flex items-center gap-2">
          <Plus className="w-4 h-4 text-red-600" /> Create Common Coupon
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Coupon Code *</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. CHILLI20"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-mono uppercase font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Discount Type &amp; Value *</label>
            <div className="flex gap-1.5">
              <select
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                className="px-2.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
              >
                <option value="percentage">%</option>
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
            <label className="font-bold text-zinc-500 block mb-1">Min Order (₹)</label>
            <input
              required
              type="number"
              min={0}
              value={form.minOrderAmount}
              onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Max Discount (₹)</label>
            <input
              required
              type="number"
              min={1}
              value={form.maxDiscount}
              onChange={(e) => setForm({ ...form, maxDiscount: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Start Date</label>
            <input
              required
              type="date"
              value={form.validFrom}
              onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Expiry Date *</label>
            <input
              required
              type="date"
              value={form.validUntil}
              onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Max Total Uses</label>
            <input
              required
              type="number"
              min={1}
              value={form.usageLimit}
              onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div>
            <label className="font-bold text-zinc-500 block mb-1">Uses Per Customer</label>
            <input
              required
              type="number"
              min={1}
              value={form.perUserLimit}
              onChange={(e) => setForm({ ...form, perUserLimit: Number(e.target.value) })}
              title="1 = Once per customer, >1 = Multiple times"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="font-bold text-zinc-500 block mb-1">Description (Shown to customers)</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Weekend feast offer on orders above ₹299"
              className="w-full px-3 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
            />
          </div>
          <div className="flex items-center gap-4 pt-4">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-red-600"
              />
              Active
            </label>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl btn-chilli font-extrabold text-xs uppercase"
            >
              {saving ? 'Creating...' : 'Create Common Coupon'}
            </button>
          </div>
        </div>
      </form>

      {/* Common Coupons List */}
      <div className="p-5 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base">Common Coupons List</h3>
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

        {filtered.length === 0 ? (
          <p className="text-xs text-zinc-500 py-6 text-center">No common coupons found.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {filtered.map((c) => {
              const badge =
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
                  className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-extrabold text-base text-red-600">{c.code}</span>
                      <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badge}`}>
                        {c.computedStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...c,
                            validFrom: c.validFrom ? new Date(c.validFrom).toISOString().split('T')[0] : todayStr,
                            validUntil: c.validUntil ? new Date(c.validUntil).toISOString().split('T')[0] : ninetyDaysLater,
                            perUserLimit: c.perUserLimit || 1,
                          })
                        }
                        title="Edit"
                        className="p-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 hover:text-red-600"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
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
                  <p className="font-bold">
                    {c.discountType === 'percentage' ? `${c.discountValue}% OFF (max ₹${c.maxDiscount})` : `Flat ₹${c.discountValue} OFF`} • Min Order ₹{c.minOrderAmount}
                  </p>
                  <p className="text-zinc-500">
                    Redeemed: {c.usedCount}/{c.usageLimit}
                    {(c.reservedCount || c.reservedBy?.length || 0) > 0 && (
                      <span className="ml-1.5 text-purple-600 dark:text-purple-300 font-bold">
                        • Reserved: {c.reservedCount ?? c.reservedBy.length}
                      </span>
                    )}{' '}
                    • Per Customer: {c.perUserLimit || 1}×
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Valid: {formatISTDate(c.validFrom || c.createdAt)} → {formatISTDate(c.validUntil)}
                  </p>
                  {c.description && <p className="text-[11px] text-[#6B4F43] dark:text-zinc-300">{c.description}</p>}
                  {((c.reservedBy && c.reservedBy.length > 0) || (c.usedBy && c.usedBy.length > 0)) && (
                    <div className="pt-1.5 border-t border-[#EAD8C8] dark:border-zinc-800 space-y-1 text-[11px]">
                      {c.reservedBy?.map((r, i) => (
                        <div key={`res-${i}`} className="text-purple-700 dark:text-purple-300 font-semibold">
                          Reserved: {r.orderNumber || 'Order'} ({r.user?.name || 'Customer'}) — ₹{r.discountApplied || 0}
                        </div>
                      ))}
                      {c.usedBy?.slice(-3).map((u, i) => (
                        <div key={`used-${i}`} className="text-emerald-700 dark:text-emerald-300 font-semibold">
                          Redeemed: {u.orderNumber || 'Order'} ({u.user?.name || 'Customer'}) — ₹{u.discountApplied || 0}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Edit Common Coupon</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Code</label>
                <input
                  required
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-mono uppercase font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Discount ({editing.discountType})</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={editing.discountValue}
                  onChange={(e) => setEditing({ ...editing, discountValue: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Min Order (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.minOrderAmount}
                  onChange={(e) => setEditing({ ...editing, minOrderAmount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Max Discount (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={editing.maxDiscount}
                  onChange={(e) => setEditing({ ...editing, maxDiscount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={editing.validUntil}
                  onChange={(e) => setEditing({ ...editing, validUntil: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Per Customer Limit</label>
                <input
                  type="number"
                  min={1}
                  value={editing.perUserLimit}
                  onChange={(e) => setEditing({ ...editing, perUserLimit: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div className="col-span-2">
                <label className="font-bold text-zinc-500 block mb-1">Description</label>
                <input
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl btn-chilli font-extrabold">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
