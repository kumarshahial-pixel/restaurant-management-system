import { useEffect, useState } from 'react';
import { Sparkles, Plus, Trash2, CheckCircle, Calendar } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

export default function DailyMenuManager() {
  const [menus, setMenus] = useState([]);
  const [foods, setFoods] = useState([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [isSpecialFestival, setIsSpecialFestival] = useState(false);
  const [festivalName, setFestivalName] = useState('');
  const [autoActivate, setAutoActivate] = useState(false);
  const [autoActivateAt, setAutoActivateAt] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);
  const [foodToAdd, setFoodToAdd] = useState('');
  const [specialPrice, setSpecialPrice] = useState('');
  const { addToast } = useSocket();

  const loadData = async () => {
    const [mRes, fRes] = await Promise.all([api.get('/daily-menus'), api.get('/foods')]);
    setMenus(mRes.data);
    setFoods(fRes.data);
    if (fRes.data.length > 0 && !foodToAdd) setFoodToAdd(fRes.data[0]._id);
  };

  useEffect(() => {
    loadData();
  }, []);

  const addItemToDraft = () => {
    if (!foodToAdd) return;
    if (selectedItems.some((i) => i.food === foodToAdd)) return;
    setSelectedItems((prev) => [
      ...prev,
      { food: foodToAdd, mealType: 'All Day', specialPrice: specialPrice ? Number(specialPrice) : undefined },
    ]);
    setSpecialPrice('');
  };

  const createMenu = async (e) => {
    e.preventDefault();
    await api.post('/daily-menus', {
      title,
      date,
      description,
      isSpecialFestival,
      festivalName,
      status: autoActivate ? 'scheduled' : 'draft',
      autoActivate,
      autoActivateAt: autoActivate && autoActivateAt ? new Date(autoActivateAt) : undefined,
      items: selectedItems,
    });
    setTitle('');
    setDescription('');
    setSelectedItems([]);
    addToast('Menu Created', 'Daily menu saved. Click PUBLISH TODAY\'S MENU to make it live!', 'success');
    loadData();
  };

  const publishMenu = async (id) => {
    const { data } = await api.post(`/daily-menus/${id}/publish`);
    addToast('Published Successfully!', `"${data.menu.title}" is now live on the customer website!`, 'success');
    loadData();
  };

  const unpublishMenu = async (id) => {
    await api.post(`/daily-menus/${id}/unpublish`);
    addToast('Menu Unpublished', 'Menu moved back to draft.', 'info');
    loadData();
  };

  const deleteMenu = async (id) => {
    await api.delete(`/daily-menus/${id}`);
    addToast('Deleted', 'Daily menu removed.', 'info');
    loadData();
  };

  return (
    <div className="space-y-8">
      {/* Create Daily Menu Form */}
      <form onSubmit={createMenu} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <h3 className="font-extrabold text-lg flex items-center gap-2">
          <Calendar className="w-5 h-5 text-red-600" /> Create / Schedule Daily Menu
        </h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Menu Title (e.g. Sunday Chef Special)" className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
          <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description..." className="px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isSpecialFestival} onChange={(e) => setIsSpecialFestival(e.target.checked)} className="accent-red-600" />
            Special Festival Menu
          </label>
          {isSpecialFestival && (
            <input value={festivalName} onChange={(e) => setFestivalName(e.target.value)} placeholder="Festival Name" className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 outline-none" />
          )}
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={autoActivate} onChange={(e) => setAutoActivate(e.target.checked)} className="accent-red-600" />
            Auto-Activate at Scheduled Time
          </label>
          {autoActivate && (
            <input type="datetime-local" value={autoActivateAt} onChange={(e) => setAutoActivateAt(e.target.value)} className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 outline-none" />
          )}
        </div>

        <div className="flex flex-wrap gap-2 items-center pt-2">
          <select value={foodToAdd} onChange={(e) => setFoodToAdd(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs">
            {foods.map((f) => <option key={f._id} value={f._id}>{f.name} ({f.dietaryType} • ₹{f.price})</option>)}
          </select>
          <input
            type="number"
            value={specialPrice}
            onChange={(e) => setSpecialPrice(e.target.value)}
            placeholder="Special Price (₹)"
            className="w-36 px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs outline-none"
          />
          <button type="button" onClick={addItemToDraft} className="px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-700 text-white text-xs font-bold flex items-center gap-1">
            <Plus className="w-4 h-4" /> Add Dish
          </button>
        </div>

        {selectedItems.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedItems.map((it, idx) => {
              const f = foods.find((x) => x._id === it.food);
              return (
                <span key={idx} className="px-3 py-1 rounded-full bg-red-600/10 text-red-600 text-xs font-bold flex items-center gap-1.5">
                  {f?.name} {it.specialPrice ? `(₹${it.specialPrice})` : ''}
                  <button type="button" onClick={() => setSelectedItems((p) => p.filter((_, i) => i !== idx))}>×</button>
                </span>
              );
            })}
          </div>
        )}

        <button type="submit" className="px-6 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700">
          Save Daily Menu
        </button>
      </form>

      {/* Menu List & History */}
      <div className="space-y-4">
        <h3 className="font-extrabold text-lg">Daily Menus & History</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {menus.map((m) => (
            <div
              key={m._id}
              className={`p-5 rounded-2xl border space-y-3 ${
                m.status === 'published'
                  ? 'bg-emerald-500/5 border-emerald-500/40'
                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    m.status === 'published' ? 'bg-emerald-600 text-white' :
                    m.status === 'scheduled' ? 'bg-orange-500 text-white' :
                    m.status === 'archived' ? 'bg-zinc-500 text-white' : 'bg-amber-500 text-black'
                  }`}>
                    {m.status}
                  </span>
                  <h4 className="font-extrabold text-base mt-1">{m.title}</h4>
                  <p className="text-xs text-zinc-500">Date: {m.date} • {m.items?.length || 0} dishes</p>
                </div>
                <button onClick={() => deleteMenu(m._id)} className="p-2 text-zinc-400 hover:text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {m.status !== 'published' ? (
                  <button
                    onClick={() => publishMenu(m._id)}
                    className="flex-1 py-2.5 px-4 rounded-xl btn-chilli font-extrabold text-xs tracking-wide shadow-lg flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" /> PUBLISH MENU
                  </button>
                ) : (
                  <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/15 text-emerald-600 font-bold text-xs flex items-center justify-center gap-1.5">
                      <CheckCircle className="w-4 h-4" /> LIVE ON WEBSITE
                    </div>
                    <button
                      onClick={() => unpublishMenu(m._id)}
                      className="py-2 px-3 rounded-xl bg-zinc-200 dark:bg-zinc-800 text-xs font-bold hover:bg-red-600 hover:text-white transition-colors"
                    >
                      Unpublish
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
