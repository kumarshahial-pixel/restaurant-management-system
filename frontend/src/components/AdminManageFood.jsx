import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Leaf,
  Flame,
  Coffee,
  PlusCircle,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const FOOD_TABS = [
  { id: 'veg', label: 'Veg Food', icon: Leaf, badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { id: 'non-veg', label: 'Non-Veg Food', icon: Flame, badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300' },
  { id: 'other', label: 'Other Food', icon: Coffee, badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
];

export const classifyFoodSection = (food) => {
  const dt = (food?.dietaryType || '').trim();
  if (dt === 'Non-Veg') return 'non-veg';
  if (dt === 'Other') return 'other';
  if (['Pure Veg', 'Veg', 'Vegan'].includes(dt)) return 'veg';
  return 'other';
};

export default function AdminManageFood({ foods = [], categories = [], onRefresh }) {
  const navigate = useNavigate();
  const { addToast } = useSocket();

  const [section, setSection] = useState('veg');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [quickEdit, setQuickEdit] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const counts = useMemo(() => {
    const c = { veg: 0, 'non-veg': 0, other: 0 };
    for (const f of foods) {
      c[classifyFoodSection(f)] += 1;
    }
    return c;
  }, [foods]);

  const filteredFoods = useMemo(() => {
    let list = foods.filter((f) => classifyFoodSection(f) === section);

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (f) =>
          (f.name || '').toLowerCase().includes(q) ||
          (f.description || '').toLowerCase().includes(q) ||
          (f.category?.name || '').toLowerCase().includes(q)
      );
    }

    if (categoryFilter !== 'all') {
      list = list.filter((f) => (f.category?._id || f.category) === categoryFilter);
    }

    if (availabilityFilter === 'available') {
      list = list.filter((f) => f.isAvailable && !f.isOutOfStock);
    } else if (availabilityFilter === 'unavailable') {
      list = list.filter((f) => !f.isAvailable || f.isOutOfStock);
    }

    const sorted = [...list];
    if (sortBy === 'name-asc') sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    else if (sortBy === 'price-asc') sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    else if (sortBy === 'price-desc') sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    else if (sortBy === 'popular') sorted.sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0));
    else sorted.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return sorted;
  }, [foods, section, search, categoryFilter, availabilityFilter, sortBy]);

  const defaultDietaryForSection = section === 'veg' ? 'Pure Veg' : section === 'non-veg' ? 'Non-Veg' : 'Other';

  const handleToggleStock = async (food) => {
    try {
      await api.patch(`/foods/${food._id}/stock`);
      addToast('Updated', `${food.name} stock status updated`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update stock', 'error');
    }
  };

  const handleToggleAvailable = async (food) => {
    try {
      await api.put(`/foods/${food._id}`, { isAvailable: !food.isAvailable });
      addToast('Updated', `${food.name} is now ${!food.isAvailable ? 'Available' : 'Hidden'}`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update availability', 'error');
    }
  };

  const handleDelete = async (food) => {
    if (!window.confirm(`Delete "${food.name}" from the menu?`)) return;
    try {
      await api.delete(`/foods/${food._id}`);
      addToast('Deleted', `${food.name} removed`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to delete item', 'error');
    }
  };

  const handleSaveQuickEdit = async (e) => {
    e.preventDefault();
    if (!quickEdit) return;
    const priceStr = String(quickEdit.price ?? '').trim();
    const priceNum = Number(priceStr);
    if (priceStr === '' || !Number.isFinite(priceNum) || priceNum < 0) {
      addToast('Validation Error', 'Please enter a valid non-negative price.', 'error');
      return;
    }
    const cleanedVariants = [];
    for (const v of quickEdit.variants || []) {
      const vName = String(v.name || '').trim();
      const vPriceStr = String(v.price ?? '').trim();
      const vPriceNum = Number(vPriceStr);
      if (!vName || vPriceStr === '' || !Number.isFinite(vPriceNum) || vPriceNum < 0) {
        addToast('Validation Error', 'Each variant must have a name and valid non-negative price.', 'error');
        return;
      }
      cleanedVariants.push({ name: vName, price: vPriceNum, isAvailable: v.isAvailable !== false });
    }
    setSavingEdit(true);
    try {
      await api.put(`/foods/${quickEdit._id}`, {
        name: quickEdit.name,
        description: quickEdit.description,
        price: priceNum,
        dietaryType: quickEdit.dietaryType,
        category: quickEdit.categoryId,
        isAvailable: quickEdit.isAvailable,
        variants: cleanedVariants,
      });
      addToast('Saved', `${quickEdit.name} updated!`, 'success');
      setQuickEdit(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update food item', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#2D1B14] dark:text-white">Manage Food Menu</h2>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
            Separated into Veg, Non-Veg, and Other categories. Changes reflect immediately on the customer menu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/admin/add-food?dietary=${encodeURIComponent(defaultDietaryForSection)}`)}
          className="px-4 py-2.5 rounded-xl btn-chilli text-xs font-extrabold inline-flex items-center gap-2 shadow"
        >
          <PlusCircle className="w-4 h-4" />
          Add {FOOD_TABS.find((t) => t.id === section)?.label}
        </button>
      </div>

      {/* Category Separation Tabs */}
      <div className="grid grid-cols-3 gap-3">
        {FOOD_TABS.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-2 transition-all ${
                active
                  ? 'border-[#B91C1C] bg-[#2D1B14] text-white shadow-md'
                  : 'border-[#EAD8C8] dark:border-zinc-800 bg-white dark:bg-[#231510] text-[#2D1B14] dark:text-zinc-200 hover:border-red-400'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FACC15]' : 'text-red-600'}`} />
                <span className="font-extrabold text-xs sm:text-sm truncate">{t.label}</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                  active ? 'bg-[#FACC15] text-[#2D1B14]' : t.badgeClass
                }`}
              >
                {counts[t.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Category, Availability & Sort Controls */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dish name or description..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs outline-none"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold outline-none"
        >
          <option value="all">All Availability</option>
          <option value="available">Available &amp; In Stock</option>
          <option value="unavailable">Unavailable / Out of Stock</option>
        </select>

        <div className="flex items-center gap-2">
          <ArrowUpDown className="w-4 h-4 text-zinc-400 shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="name-asc">Sort: Name (A–Z)</option>
            <option value="price-asc">Sort: Price (Low → High)</option>
            <option value="price-desc">Sort: Price (High → Low)</option>
            <option value="popular">Sort: Most Ordered</option>
          </select>
        </div>
      </div>

      {/* Food Items Grid */}
      {filteredFoods.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center space-y-2">
          <p className="font-bold text-sm text-[#2D1B14] dark:text-zinc-200">
            No items found in {FOOD_TABS.find((t) => t.id === section)?.label}.
          </p>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
            Try clearing filters or add a new item to this category.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFoods.map((f) => (
            <div
              key={f._id}
              className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col justify-between gap-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <img src={f.image} alt={f.name} className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#EAD8C8]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold text-sm truncate text-[#2D1B14] dark:text-white">{f.name}</p>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 shrink-0">
                      {f.dietaryType}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-red-600 mt-0.5">
                    {Array.isArray(f.variants) && f.variants.length > 0
                      ? f.variants.map((v) => `${v.name} ₹${v.price}`).join(' • ')
                      : f.halfPrice > 0
                      ? `Half ₹${f.halfPrice} / Full ₹${f.fullPrice || f.price}`
                      : `₹${f.price}`}
                    {f.category?.name ? ` • ${f.category.name}` : ''}
                  </p>
                  <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 line-clamp-1 mt-0.5">{f.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleAvailable(f)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 ${
                      f.isAvailable
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600'
                    }`}
                  >
                    {f.isAvailable ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {f.isAvailable ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStock(f)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                      f.isOutOfStock ? 'bg-red-600 text-white' : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {f.isOutOfStock ? 'Out of Stock' : 'In Stock'}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setQuickEdit({
                        _id: f._id,
                        name: f.name,
                        description: f.description || '',
                        price: f.price !== undefined && f.price !== null ? String(f.price) : '',
                        dietaryType: f.dietaryType,
                        categoryId: f.category?._id || f.category || '',
                        isAvailable: f.isAvailable ?? true,
                        variants: Array.isArray(f.variants)
                          ? f.variants.map((v) => ({
                              name: v.name || '',
                              price: v.price !== undefined && v.price !== null ? String(v.price) : '',
                              isAvailable: v.isAvailable !== false,
                            }))
                          : [],
                      })
                    }
                    title="Quick Edit"
                    className="px-2 py-1 rounded-lg bg-[#FFF8F0] dark:bg-zinc-800 text-[10px] font-bold hover:text-red-600"
                  >
                    Quick Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/add-food?edit=${f._id}`)}
                    title="Full Edit (with image)"
                    className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:text-red-600"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(f)}
                    title="Delete"
                    className="p-1.5 text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick Edit Modal */}
      {quickEdit && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveQuickEdit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-extrabold text-[#2D1B14] dark:text-white">Quick Edit Food Item</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Name</label>
                <input
                  required
                  value={quickEdit.name}
                  onChange={(e) => setQuickEdit({ ...quickEdit, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-zinc-500 block mb-1">Price (₹)</label>
                  <input
                    required
                    type="number"
                    step="any"
                    min={0}
                    value={quickEdit.price}
                    onChange={(e) => setQuickEdit({ ...quickEdit, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                  />
                </div>
                <div>
                  <label className="font-bold text-zinc-500 block mb-1">Food Section</label>
                  <select
                    value={quickEdit.dietaryType}
                    onChange={(e) => setQuickEdit({ ...quickEdit, dietaryType: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                  >
                    <option value="Pure Veg">Pure Veg</option>
                    <option value="Veg">Veg</option>
                    <option value="Vegan">Vegan</option>
                    <option value="Non-Veg">Non-Veg</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Category</label>
                <select
                  value={quickEdit.categoryId}
                  onChange={(e) => setQuickEdit({ ...quickEdit, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                >
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={quickEdit.description}
                  onChange={(e) => setQuickEdit({ ...quickEdit, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickEdit(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl btn-chilli text-xs font-extrabold"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
