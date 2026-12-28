import { useEffect, useState } from 'react';
import { Search, Leaf, Flame } from 'lucide-react';
import api from '../api/axios';
import FoodCard from '../components/FoodCard';
import SkeletonCard from '../components/SkeletonCard';

export default function DietaryMenuPage({ mode }) {
  const isVeg = mode === 'veg';
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState(1000);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/foods/categories').then(({ data }) => setCategories(data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    params.append('dietaryType', isVeg ? 'VegOnly' : 'Non-Veg');
    if (search) params.append('search', search);
    if (category !== 'all') params.append('category', category);
    if (maxPrice < 1000) params.append('maxPrice', maxPrice);

    api
      .get(`/foods?${params.toString()}`)
      .then(({ data }) => {
        // Strict client-side guard to never mix Veg and Non-Veg
        const strictlyFiltered = data.filter((f) =>
          isVeg ? f.dietaryType !== 'Non-Veg' : f.dietaryType === 'Non-Veg'
        );
        setFoods(strictlyFiltered);
      })
      .finally(() => setLoading(false));
  }, [isVeg, search, category, maxPrice]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div
        className={`rounded-3xl p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 ${
          isVeg
            ? 'bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-600'
            : 'bg-gradient-to-r from-red-900 via-red-700 to-orange-600'
        }`}
      >
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-black/25 px-3 py-1 rounded-full">
            {isVeg ? <Leaf className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
            {isVeg ? '100% Vegetarian Kitchen Section' : 'Signature Non-Veg Grill & Curry Section'}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold">
            {isVeg ? 'PURE VEG MENU' : 'NON-VEG MENU'}
          </h1>
          <p className="text-sm text-white/90">
            {isVeg
              ? 'Exclusively vegetarian and vegan dishes — zero Non-Veg items shown here.'
              : 'Exclusively non-vegetarian tandoori, biryani, and curry specialties.'}
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/15 text-xs font-bold">
          {foods.length} Dishes Available
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isVeg ? 'Search Paneer, Dal Makhani, Dosa...' : 'Search Chicken Biryani, Tikka...'}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>

        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span>Max Price</span>
              <span>₹{maxPrice}</span>
            </div>
            <input
              type="range"
              min="100"
              max="1000"
              step="50"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-red-600"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => <SkeletonCard key={n} />)}
        </div>
      ) : foods.length === 0 ? (
        <div className="py-16 text-center text-zinc-500">No dishes match your filters.</div>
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
