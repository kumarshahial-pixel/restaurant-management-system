import { useEffect, useState } from 'react';
import { Search, Leaf, Flame, Sparkles, Coffee } from 'lucide-react';
import api from '../api/axios';
import FoodCard from '../components/FoodCard';
import SkeletonCard from '../components/SkeletonCard';

const DIET_TABS = ['All', 'Veg', 'Non-Veg', 'Other'];

export default function FoodMenu() {
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [dietTab, setDietTab] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/foods/categories').then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.append('search', search.trim());
    if (category !== 'all') params.append('category', category);
    if (dietTab === 'Veg') params.append('dietaryType', 'VegOnly');
    if (dietTab === 'Non-Veg') params.append('dietaryType', 'Non-Veg');
    if (dietTab === 'Other') params.append('dietaryType', 'Other');

    api
      .get(`/foods?${params.toString()}`)
      .then(({ data }) => setFoods(data))
      .catch(() => setFoods([]))
      .finally(() => setLoading(false));
  }, [search, category, dietTab]);

  const vegFoods = foods.filter((f) => ['Pure Veg', 'Veg', 'Vegan'].includes(f.dietaryType));
  const nonVegFoods = foods.filter((f) => f.dietaryType === 'Non-Veg');
  const otherFoods = foods.filter((f) => f.dietaryType === 'Other');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Offer Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white p-6 sm:p-8 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Chilli Express Official Menu
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold mt-2">Freshly Cooked to Order</h1>
          <p className="text-amber-100 text-sm sm:text-base mt-1">
            New Bypass Road, NH-30A, Daniyawan (Patna) &bull; Delivery: 11 AM to 9 PM
          </p>
        </div>
        <div className="bg-white/10 backdrop-blur border border-[#FACC15]/40 rounded-2xl px-5 py-3.5 text-sm">
          <div className="font-extrabold text-[#FACC15]">Flat 10% OFF</div>
          <div className="text-amber-50 text-xs">On Home Delivery orders ₹1500 or above</div>
        </div>
      </div>

      {/* Search & Veg/Non-Veg Filter */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between shadow-sm">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search soup, chowmein, roll, biryani, kabab, pakoda..."
            className="w-full pl-12 pr-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm sm:text-base outline-none focus:border-red-600"
          />
        </div>

        <div className="flex items-center gap-2">
          {DIET_TABS.map((t) => (
            <button
              key={t}
              onClick={() => setDietTab(t)}
              className={`px-4 py-2.5 rounded-xl text-sm font-extrabold flex items-center gap-1.5 transition-all ${
                dietTab === t
                  ? t === 'Veg'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'bg-[#B91C1C] text-white shadow'
                  : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#2D1B14] dark:text-zinc-200'
              }`}
            >
              {t === 'Veg' && <Leaf className="w-4 h-4" />}
              {t === 'Non-Veg' && <Flame className="w-4 h-4" />}
              {t === 'Other' && <Coffee className="w-4 h-4" />}
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Category Navigation Pills */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setCategory('all')}
          className={`shrink-0 px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wide transition-all ${
            category === 'all'
              ? 'bg-[#FACC15] text-[#2D1B14] shadow'
              : 'bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-[#4B362E] dark:text-zinc-300 hover:border-red-500'
          }`}
        >
          All Categories
        </button>
        {categories.map((c) => (
          <button
            key={c._id}
            onClick={() => setCategory(c._id)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wide transition-all ${
              category === c._id
                ? 'bg-[#FACC15] text-[#2D1B14] shadow'
                : 'bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-[#4B362E] dark:text-zinc-300 hover:border-red-500'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Menu Sections */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <SkeletonCard key={n} />
          ))}
        </div>
      ) : foods.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-[#6B4F43] dark:text-zinc-400">
          No dishes match your search or selected filters.
        </div>
      ) : dietTab === 'All' ? (
        <div className="space-y-12">
          {vegFoods.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b-2 border-emerald-600/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                    <Leaf className="w-4 h-4" />
                  </span>
                  <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">
                    Pure Veg Section ({vegFoods.length})
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {vegFoods.map((food) => (
                  <FoodCard key={food._id} food={food} />
                ))}
              </div>
            </section>
          )}

          {nonVegFoods.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b-2 border-red-600/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center">
                    <Flame className="w-4 h-4" />
                  </span>
                  <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">
                    Non-Veg Section ({nonVegFoods.length})
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {nonVegFoods.map((food) => (
                  <FoodCard key={food._id} food={food} />
                ))}
              </div>
            </section>
          )}

          {otherFoods.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center justify-between border-b-2 border-amber-500/30 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-amber-500 text-[#2D1B14] flex items-center justify-center">
                    <Coffee className="w-4 h-4" />
                  </span>
                  <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">
                    Other / Beverages &amp; Sides ({otherFoods.length})
                  </h2>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {otherFoods.map((food) => (
                  <FoodCard key={food._id} food={food} />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {foods.map((food) => (
            <FoodCard key={food._id} food={food} />
          ))}
        </div>
      )}
    </div>
  );
}
