import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Plus, Upload, ArrowLeft, Sparkles, Save } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

export default function AddFoodItem() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useSocket();

  const [existingFoods, setExistingFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchExisting, setSearchExisting] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [dietaryType, setDietaryType] = useState('Pure Veg');
  const [spiceLevel, setSpiceLevel] = useState('Medium');
  const [price, setPrice] = useState('');
  const [halfPrice, setHalfPrice] = useState('');
  const [fullPrice, setFullPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [prepTimeMinutes, setPrepTimeMinutes] = useState(20);
  const [ingredients, setIngredients] = useState('');
  const [image, setImage] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [isTodaysSpecial, setIsTodaysSpecial] = useState(false);
  const [customGroup, setCustomGroup] = useState('Portion');
  const [customOptions, setCustomOptions] = useState('Half:0, Full:120');
  const [variants, setVariants] = useState([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/foods'), api.get('/foods/categories')]).then(([fRes, cRes]) => {
      setExistingFoods(fRes.data);
      setCategories(cRes.data);
      if (cRes.data.length > 0) setCategory(cRes.data[0]._id);
      const editParam = searchParams.get('edit');
      const dietaryParam = searchParams.get('dietary');
      if (editParam) {
        const target = fRes.data.find((x) => x._id === editParam);
        if (target) loadExistingDish(target, true);
      } else if (dietaryParam && ['Pure Veg', 'Veg', 'Non-Veg', 'Vegan', 'Other'].includes(dietaryParam)) {
        setDietaryType(dietaryParam);
      }
    });
  }, []);

  const loadExistingDish = (f, asEdit = false) => {
    setEditingId(asEdit ? f._id : null);
    setName(asEdit ? f.name : `${f.name} (Special)`);
    setDescription(f.description || '');
    setCategory(f.category?._id || f.category || categories[0]?._id || '');
    setDietaryType(f.dietaryType || 'Pure Veg');
    setSpiceLevel(f.spiceLevel || 'Medium');
    setPrice(f.price !== undefined && f.price !== null ? String(f.price) : '');
    setHalfPrice(f.halfPrice !== undefined && f.halfPrice !== null ? String(f.halfPrice) : '');
    setFullPrice(f.fullPrice !== undefined && f.fullPrice !== null ? String(f.fullPrice) : '');
    setDiscountPrice(f.discountPrice !== undefined && f.discountPrice !== null && f.discountPrice > 0 ? String(f.discountPrice) : '');
    setVariants(
      Array.isArray(f.variants)
        ? f.variants.map((v) => ({
            name: v.name || '',
            price: v.price !== undefined && v.price !== null ? String(v.price) : '',
            isAvailable: v.isAvailable !== false,
          }))
        : []
    );
    setPrepTimeMinutes(f.prepTimeMinutes || 20);
    setIngredients((f.ingredients || []).join(', '));
    setImage(f.image || '');
    setIsAvailable(f.isAvailable ?? true);
    setIsBestseller(Boolean(f.isBestseller));
    setIsTodaysSpecial(Boolean(f.isTodaysSpecial));
    addToast(asEdit ? 'Editing Dish' : 'Dish Template Loaded', f.name, 'info');
  };

  const addVariantRow = () => {
    setVariants((prev) => [...prev, { name: '', price: '', isAvailable: true }]);
  };

  const updateVariantRow = (idx, field, val) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: val } : v)));
  };

  const removeVariantRow = (idx) => {
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const cleanedVariants = [];
    for (const v of variants) {
      const vName = String(v.name || '').trim();
      const vPriceStr = String(v.price ?? '').trim();
      if (!vName) {
        setFormError('Every variant must have a name (e.g. Half, Full, Family Pack).');
        return;
      }
      const vPriceNum = Number(vPriceStr);
      if (vPriceStr === '' || !Number.isFinite(vPriceNum) || vPriceNum < 0) {
        setFormError(`Variant "${vName}" must have a valid price.`);
        return;
      }
      cleanedVariants.push({ name: vName, price: vPriceNum, isAvailable: v.isAvailable !== false });
    }

    const priceStr = String(price ?? '').trim();
    let finalPrice = Number(priceStr);
    if (priceStr === '') {
      if (cleanedVariants.length > 0) {
        finalPrice = Math.min(...cleanedVariants.map((v) => v.price));
      } else {
        setFormError('Please enter a valid Price (₹).');
        return;
      }
    } else if (!Number.isFinite(finalPrice) || finalPrice < 0) {
      setFormError('Price must be a valid non-negative number.');
      return;
    }

    for (const [label, val] of [
      ['Half Price', halfPrice],
      ['Full Price', fullPrice],
      ['Discounted Price', discountPrice],
    ]) {
      const s = String(val ?? '').trim();
      if (s !== '' && (!Number.isFinite(Number(s)) || Number(s) < 0)) {
        setFormError(`${label} must be a valid non-negative number.`);
        return;
      }
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('dietaryType', dietaryType);
      formData.append('spiceLevel', spiceLevel);
      formData.append('price', String(finalPrice));
      if (String(halfPrice ?? '').trim() !== '') formData.append('halfPrice', String(halfPrice).trim());
      else formData.append('halfPrice', '');
      if (String(fullPrice ?? '').trim() !== '') formData.append('fullPrice', String(fullPrice).trim());
      else formData.append('fullPrice', '');
      formData.append('discountPrice', String(discountPrice ?? '').trim() !== '' ? String(discountPrice).trim() : '0');
      formData.append('variants', JSON.stringify(cleanedVariants));
      formData.append('prepTimeMinutes', prepTimeMinutes);
      formData.append('ingredients', ingredients);
      formData.append('isAvailable', isAvailable);
      formData.append('isBestseller', isBestseller);
      formData.append('isTodaysSpecial', isTodaysSpecial);
      if (imageFile) formData.append('imageFile', imageFile);
      else if (image) formData.append('image', image);

      if (customGroup && customOptions) {
        const opts = customOptions
          .split(',')
          .map((pair) => {
            const [label, extra] = pair.split(':').map((s) => s.trim());
            return label ? { label, extraPrice: Number(extra) || 0 } : null;
          })
          .filter(Boolean);
        if (opts.length > 0) {
          formData.append('customizations', JSON.stringify([{ name: customGroup, options: opts }]));
        }
      }

      if (editingId) {
        await api.put(`/foods/${editingId}`, formData);
        addToast('Dish Updated!', `${name} has been updated.`, 'success');
      } else {
        await api.post('/foods', formData);
        addToast('Dish Created!', `${name} added to Chilli Express menu.`, 'success');
      }
      navigate(-1);
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to save dish', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredExisting = existingFoods.filter((f) =>
    f.name.toLowerCase().includes(searchExisting.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-500 hover:text-red-600 mb-2">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
          <h1 className="text-3xl font-extrabold">{editingId ? 'Edit Food Item' : 'Add Food Item (Manual & Template)'}</h1>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Left: Search Existing Dishes */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit">
          <h2 className="font-extrabold text-base">Select Existing Dish (Edit or Clone)</h2>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
            <input
              value={searchExisting}
              onChange={(e) => setSearchExisting(e.target.value)}
              placeholder="Search dishes..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs outline-none"
            />
          </div>
          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredExisting.map((f) => (
              <div key={f._id} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold truncate">{f.name}</p>
                  <p className="text-zinc-500">₹{f.price} • {f.dietaryType}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button type="button" onClick={() => loadExistingDish(f, true)} className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-bold">
                    Edit
                  </button>
                  <button type="button" onClick={() => loadExistingDish(f, false)} className="px-2.5 py-1 rounded-lg bg-red-600/10 text-red-600 font-bold">
                    Clone
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Create / Edit Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5 shadow-sm">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-bold">
              {formError}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-zinc-500">Food Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Special Kadai Paneer" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Category *</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm">
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Food Type *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
                {['Pure Veg', 'Non-Veg', 'Vegan', 'Other'].map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setDietaryType(t)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      dietaryType === t ? 'border-red-600 bg-red-600 text-white' : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Price (₹) {variants.length > 0 ? '(optional if variants set)' : '*'}</label>
              <input required={variants.length === 0} type="number" step="any" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="299" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Half Price (₹, optional)</label>
              <input type="number" step="any" min="0" value={halfPrice} onChange={(e) => setHalfPrice(e.target.value)} placeholder="e.g. 150" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Full Price (₹, optional)</label>
              <input type="number" step="any" min="0" value={fullPrice} onChange={(e) => setFullPrice(e.target.value)} placeholder="e.g. 280" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Discounted Price (₹)</label>
              <input type="number" step="any" min="0" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} placeholder="249" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            {/* Multiple Prices / Variants Section */}
            <div className="sm:col-span-2 p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                    Multiple Prices / Variants (e.g. Half, Full, Family Pack)
                  </h3>
                  <p className="text-[11px] text-zinc-500">
                    Add size or pack variants with separate prices and independent availability.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addVariantRow}
                  className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 shrink-0"
                >
                  + Add Variant
                </button>
              </div>
              {variants.length > 0 && (
                <div className="space-y-2">
                  {variants.map((v, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={v.name}
                        onChange={(e) => updateVariantRow(idx, 'name', e.target.value)}
                        placeholder="Variant name (e.g. Family Pack)"
                        className="col-span-5 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-bold outline-none"
                      />
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={v.price}
                        onChange={(e) => updateVariantRow(idx, 'price', e.target.value)}
                        placeholder="Price ₹"
                        className="col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-bold outline-none"
                      />
                      <label className="col-span-3 flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={v.isAvailable !== false}
                          onChange={(e) => updateVariantRow(idx, 'isAvailable', e.target.checked)}
                          className="accent-red-600"
                        />
                        Available
                      </label>
                      <button
                        type="button"
                        onClick={() => removeVariantRow(idx)}
                        className="col-span-1 text-red-600 hover:text-red-700 text-xs font-extrabold text-center"
                        title="Remove variant"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Preparation Time (mins)</label>
              <input type="number" value={prepTimeMinutes} onChange={(e) => setPrepTimeMinutes(e.target.value)} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Spice Level</label>
              <select value={spiceLevel} onChange={(e) => setSpiceLevel(e.target.value)} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm">
                {['Mild', 'Medium', 'Hot', 'Extra Spicy'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-zinc-500">Description *</label>
              <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Rich, authentic preparation..." className="w-full mt-1 p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-zinc-500">Ingredients (comma separated)</label>
              <input value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="Paneer, Butter, Tomato, Cashew, Spices" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Image URL</label>
              <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500 flex items-center gap-1"><Upload className="w-3.5 h-3.5" /> Or Upload Food Image</label>
              <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="w-full mt-1 text-xs" />
            </div>

            <div>
              <label className="text-xs font-bold text-zinc-500">Customization Group</label>
              <input value={customGroup} onChange={(e) => setCustomGroup(e.target.value)} placeholder="Portion" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-500">Options (Label:ExtraPrice)</label>
              <input value={customOptions} onChange={(e) => setCustomOptions(e.target.value)} placeholder="Half:0, Full:120" className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-bold pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} className="accent-red-600" />
              Available for Order
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isBestseller} onChange={(e) => setIsBestseller(e.target.checked)} className="accent-red-600" />
              Mark as Bestseller
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isTodaysSpecial} onChange={(e) => setIsTodaysSpecial(e.target.checked)} className="accent-red-600" />
              <Sparkles className="w-3.5 h-3.5 text-orange-500" /> Mark as Today's Special
            </label>
          </div>

          <button type="submit" disabled={saving} className="w-full py-3.5 rounded-xl btn-chilli font-bold text-sm flex items-center justify-center gap-2">
            {editingId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {saving ? 'Saving Dish...' : editingId ? 'Save Dish Changes' : 'Save & Add Dish to Menu'}
          </button>
        </form>
      </div>
    </div>
  );
}
