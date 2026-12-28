import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Clock, QrCode, Utensils, Search } from 'lucide-react';
import api from '../api/axios';
import FoodCard from '../components/FoodCard';
import SkeletonCard from '../components/SkeletonCard';
import { useSocket } from '../context/SocketContext';
import { useCart } from '../context/CartContext';

const FILTER_TABS = ['All Items', 'Pure Veg', 'Non-Veg', 'Popular Items', "Today's Special", 'New Arrivals'];

export default function TodaysMenu() {
  const [menu, setMenu] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All Items');
  const [search, setSearch] = useState('');
  const { socket } = useSocket();
  const { setTableNumber, tableNumber } = useCart();

  const fetchTodayMenu = async () => {
    try {
      const { data } = await api.get('/daily-menus/today');
      setMenu(data);
    } catch {
      setMenu(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodayMenu();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handler = () => fetchTodayMenu();
    socket.on('menu:published', handler);
    return () => socket.off('menu:published', handler);
  }, [socket]);

  let filteredItems = (menu?.items || []).filter((entry) => Boolean(entry.food));
  if (search) {
    filteredItems = filteredItems.filter((e) =>
      e.food.name.toLowerCase().includes(search.toLowerCase())
    );
  }
  if (activeTab === 'Pure Veg') {
    filteredItems = filteredItems.filter((e) => e.food.dietaryType !== 'Non-Veg');
  } else if (activeTab === 'Non-Veg') {
    filteredItems = filteredItems.filter((e) => e.food.dietaryType === 'Non-Veg');
  } else if (activeTab === 'Popular Items') {
    filteredItems = filteredItems.filter((e) => e.food.isBestseller || e.food.orderCount > 250);
  } else if (activeTab === "Today's Special") {
    filteredItems = filteredItems.filter((e) => e.food.isTodaysSpecial || e.isChefSpecial);
  } else if (activeTab === 'New Arrivals') {
    filteredItems = [...filteredItems].reverse();
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {tableNumber && (
        <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <QrCode className="w-6 h-6 text-orange-500" />
            <div>
              <p className="text-sm font-bold">QR Table Ordering Active — Table {tableNumber}</p>
              <p className="text-xs text-zinc-500">Orders placed now will be served directly to Table {tableNumber}.</p>
            </div>
          </div>
          <button onClick={() => setTableNumber('')} className="text-xs font-bold text-red-600 hover:underline">
            Clear Table
          </button>
        </div>
      )}

      <div className="rounded-3xl bg-gradient-to-r from-[#7F1D1D] via-[#B91C1C] to-[#F97316] text-white p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-black/25 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" /> Available All Day • Live Published Menu
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold">{menu?.title || "Today's Published Menu"}</h1>
          <p className="text-sm text-white/90 max-w-2xl">
            {menu?.description || 'Order any available dish at any time — no breakfast, lunch, or dinner time restrictions.'}
          </p>
          {menu?.publishedAt && (
            <p className="text-xs text-white/80 flex items-center gap-1.5 pt-1">
              <Clock className="w-3.5 h-3.5" /> Published {new Date(menu.publishedAt).toLocaleString('en-IN')}
              {menu.publishedBy?.name ? ` by ${menu.publishedBy.name}` : ''}
            </p>
          )}
        </div>
        <div className="flex gap-2 shrink-0">
          <Link to="/veg-menu" className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700">
            Pure Veg Menu
          </Link>
          <Link to="/non-veg-menu" className="px-4 py-2.5 rounded-xl bg-white text-red-700 font-bold text-xs hover:bg-zinc-100">
            Non-Veg Menu
          </Link>
        </div>
      </div>

      {/* Filters without meal timing restrictions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((t) => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeTab === t
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search today's menu..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => <SkeletonCard key={n} />)}
        </div>
      ) : !menu || filteredItems.length === 0 ? (
        <div className="py-20 text-center space-y-3 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800">
          <Utensils className="w-10 h-10 text-zinc-400 mx-auto" />
          <p className="font-bold text-lg">No dishes match this filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((entry, idx) => (
            <FoodCard key={`${entry.food._id}-${idx}`} food={entry.food} />
          ))}
        </div>
      )}
    </div>
  );
}
