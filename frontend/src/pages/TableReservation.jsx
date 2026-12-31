import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Users, Sparkles, CheckCircle2, Download } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const DINING_CARDS = [
  {
    id: 'Indoor Dining',
    title: 'Indoor Dining',
    subtitle: '2, 4, 6 & 8-Seater Plush AC Tables',
    img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'Outdoor Dining',
    title: 'Outdoor Dining',
    subtitle: 'Open-Air & Garden Courtyard Seating',
    img: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=600&q=80',
  },
  {
    id: 'Private Cabin',
    title: 'Private Cabin',
    subtitle: 'Couple, Family & Group Private Cabins',
    img: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=600&q=80',
  },
];

const DURATIONS = [
  { label: '30 Minutes', value: 30 },
  { label: '1 Hour', value: 60 },
  { label: '1.5 Hours', value: 90 },
  { label: '2 Hours', value: 120 },
  { label: '3 Hours', value: 180 },
];

export default function TableReservation() {
  const { user } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [startTime, setStartTime] = useState('19:30');
  const [duration, setDuration] = useState(60);
  const [customDuration, setCustomDuration] = useState('');
  const [guests, setGuests] = useState(2);
  const [diningArea, setDiningArea] = useState('All');
  const [availableTables, setAvailableTables] = useState([]);
  const [endTime, setEndTime] = useState('');
  const [selectedTable, setSelectedTable] = useState(null);
  const [occasion, setOccasion] = useState('Regular Dining');
  const [specialPackage, setSpecialPackage] = useState('None');
  const [specialRequests, setSpecialRequests] = useState('');
  const [foods, setFoods] = useState([]);
  const [preOrderIds, setPreOrderIds] = useState([]);
  const [confirmed, setConfirmed] = useState(null);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const effectiveDuration = customDuration ? Number(customDuration) : duration;

  const checkAvailability = async (overrideArea) => {
    const areaToQuery = overrideArea !== undefined ? overrideArea : diningArea;
    setChecking(true);
    setError('');
    setSelectedTable(null);
    try {
      const { data } = await api.get('/reservations/available', {
        params: { date, startTime, durationMinutes: effectiveDuration, guests, diningArea: areaToQuery },
      });
      setAvailableTables(data.availableTables);
      setEndTime(data.endTime);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to check availability');
      setAvailableTables([]);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkAvailability();
    api.get('/foods?availableOnly=true').then(({ data }) => setFoods(data.slice(0, 6))).catch(() => {});
  }, []);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!user) {
      localStorage.setItem(
        'chilli_pending_action',
        JSON.stringify({ type: 'BOOK_TABLE', returnTo: '/reserve' })
      );
      addToast('Sign In Required', 'Please log in to confirm your table reservation.', 'info');
      navigate('/login');
      return;
    }
    if (!selectedTable) {
      setError('Please select an available table or cabin first.');
      return;
    }
    setError('');
    try {
      const preOrderedItems = foods
        .filter((f) => preOrderIds.includes(f._id))
        .map((f) => ({ food: f._id, name: f.name, quantity: 1, price: f.discountPrice || f.price }));

      const { data } = await api.post('/reservations', {
        tableId: selectedTable._id,
        date,
        startTime,
        durationMinutes: effectiveDuration,
        guests,
        diningArea: selectedTable.diningArea,
        occasion,
        specialPackage,
        preOrderedItems,
        specialRequests,
      });
      setConfirmed(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      addToast('Reservation Submitted!', `Booking ${data.bookingId} created.`, 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed');
    }
  };

  if (confirmed) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10 sm:py-14 text-center space-y-5">
        <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2D1B14] dark:text-white">
          Table Reservation Submitted!
        </h1>
        <p className="text-sm text-[#6B4F43] dark:text-zinc-300">
          Your booking details are below. You can track real-time approval in My Reservations.
        </p>
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#231510] border-2 border-[#FACC15]/50 shadow-xl space-y-3 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAD8C8] dark:border-zinc-800">
            <div>
              <span className="text-[11px] font-bold uppercase text-zinc-500 block">Reservation ID</span>
              <span className="text-lg sm:text-xl font-mono font-extrabold text-red-600">{confirmed.bookingId}</span>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                confirmed.status === 'Confirmed'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              }`}
            >
              Status: {confirmed.status || 'Pending'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
            <div>
              <span className="text-[11px] font-bold text-zinc-500 block">Date</span>
              <span className="font-extrabold">{confirmed.date}</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-zinc-500 block">Time Slot</span>
              <span className="font-extrabold">
                {confirmed.startTime} – {confirmed.endTime}
              </span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-zinc-500 block">Guests</span>
              <span className="font-extrabold">{confirmed.guests} Guests</span>
            </div>
            <div>
              <span className="text-[11px] font-bold text-zinc-500 block">Table &amp; Area</span>
              <span className="font-extrabold">
                Table {confirmed.table?.tableNumber || 'Assigned'} • {confirmed.diningArea}
              </span>
            </div>
          </div>
          {confirmed.qrCodeDataUrl && (
            <div className="pt-3 text-center">
              <img
                src={confirmed.qrCodeDataUrl}
                alt="Booking QR"
                className="w-40 h-40 mx-auto rounded-xl border p-2 bg-white"
              />
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={async () => {
              try {
                const resp = await api.get(`/reservations/${confirmed._id}/pdf`, { responseType: 'blob' });
                const url = window.URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = `ChilliExpress-Booking-${confirmed.bookingId}.pdf`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.URL.revokeObjectURL(url);
              } catch {
                addToast('Error', 'Unable to download booking PDF right now.', 'error');
              }
            }}
            className="px-5 py-2.5 rounded-xl bg-[#2D1B14] text-[#FACC15] text-sm font-extrabold inline-flex items-center gap-2 hover:bg-red-700"
          >
            <Download className="w-4 h-4" /> Download Booking PDF ({confirmed.status === 'Confirmed' ? 'Confirmed' : 'Pending'})
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-bookings')}
            className="px-6 py-3 rounded-xl btn-chilli font-extrabold text-sm"
          >
            View My Reservations
          </button>
          <button
            type="button"
            onClick={() => setConfirmed(null)}
            className="px-6 py-3 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 font-bold text-sm"
          >
            Book Another Table
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-red-600">Zero-Overlap Smart Booking</span>
        <h1 className="text-3xl sm:text-4xl font-extrabold mt-1">Book Your Table or Private Cabin</h1>
      </div>

      {/* Visual Cards for Indoor, Outdoor & Private Cabin */}
      <div className="grid md:grid-cols-3 gap-5">
        {DINING_CARDS.map((card) => {
          const active = diningArea === card.id;
          return (
            <button
              type="button"
              key={card.id}
              onClick={() => {
                const next = active ? 'All' : card.id;
                setDiningArea(next);
                checkAvailability(next);
              }}
              className={`group relative rounded-2xl overflow-hidden h-48 text-left transition-all border-2 ${
                active ? 'border-red-600 ring-4 ring-red-600/25 scale-[1.01]' : 'border-transparent hover:border-orange-500'
              }`}
            >
              <img src={card.img} alt={card.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-5 flex flex-col justify-end">
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                  {active ? '✓ Selected' : 'Click to Filter'}
                </span>
                <h3 className="text-xl font-extrabold text-white">{card.title}</h3>
                <p className="text-xs text-zinc-200 mt-0.5">{card.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>

      {error && <div className="p-4 rounded-xl bg-red-600/10 border border-red-500/30 text-red-600 text-sm font-medium">{error}</div>}

      {/* Slot Finder */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
        <div>
          <label className="text-xs font-bold text-zinc-500 flex items-center gap-1 mb-1"><Calendar className="w-3.5 h-3.5" /> Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
        </div>
        <div>
          <label className="text-xs font-bold text-zinc-500 flex items-center gap-1 mb-1"><Clock className="w-3.5 h-3.5" /> Arrival</label>
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
        </div>
        <div>
          <label className="text-xs font-bold text-zinc-500 mb-1 block">Duration</label>
          <select value={duration} onChange={(e) => { setDuration(Number(e.target.value)); setCustomDuration(''); }} className="w-full px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none">
            {DURATIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-bold text-zinc-500 mb-1 block">Custom (mins)</label>
          <input type="number" min="30" max="240" placeholder="e.g. 150" value={customDuration} onChange={(e) => setCustomDuration(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
        </div>
        <div>
          <label className="text-xs font-bold text-zinc-500 flex items-center gap-1 mb-1"><Users className="w-3.5 h-3.5" /> Guests</label>
          <input type="number" min="1" max="20" value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="w-full px-3 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
        </div>
        <button onClick={() => checkAvailability()} disabled={checking} className="py-2.5 px-4 rounded-xl btn-chilli font-bold text-sm">
          {checking ? 'Checking...' : 'Find Tables'}
        </button>
      </div>

      <form onSubmit={handleBook} className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg">
              Available Tables & Cabins ({availableTables.length}) {endTime && <span className="text-xs font-normal text-zinc-500">• Slot {startTime} to {endTime}</span>}
            </h2>
            {diningArea !== 'All' && (
              <button type="button" onClick={() => { setDiningArea('All'); checkAvailability('All'); }} className="text-xs font-bold text-red-600 hover:underline">
                Show All Spaces
              </button>
            )}
          </div>

          {availableTables.length === 0 ? (
            <div className="p-8 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center text-sm text-zinc-500">
              No tables or cabins available for this slot. Try another time, guest count, or space.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {availableTables.map((t) => (
                <button
                  type="button"
                  key={t._id}
                  onClick={() => setSelectedTable(t)}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    selectedTable?._id === t._id
                      ? 'border-red-600 bg-red-600/10 ring-2 ring-red-600/30'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-orange-500'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-extrabold text-base">{t.tableNumber}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-bold">{t.capacity} Seats</span>
                  </div>
                  <p className="text-xs font-semibold text-orange-500 mt-1">{t.diningArea}</p>
                  {t.seatingSubType && <p className="text-[11px] text-zinc-500">{t.seatingSubType}</p>}
                  <p className="text-[10px] text-zinc-400 mt-1">Status: {t.occupancyStatus} • {t.cleaningStatus}</p>
                </button>
              ))}
            </div>
          )}

          {/* Pre-order food while booking */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-orange-500" /> Pre-order Dishes (Optional)</h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {foods.map((f) => {
                const checked = preOrderIds.includes(f._id);
                return (
                  <label key={f._id} className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 text-xs cursor-pointer">
                    <span className="font-medium truncate pr-2">{f.name} (₹{f.discountPrice || f.price})</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setPreOrderIds((prev) => (checked ? prev.filter((id) => id !== f._id) : [...prev, f._id]))
                      }
                      className="accent-red-600"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit">
          <h2 className="font-bold text-lg">Special Occasion & Confirm</h2>
          <div>
            <label className="text-xs font-bold text-zinc-500 mb-1 block">Occasion</label>
            <select value={occasion} onChange={(e) => setOccasion(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm">
              {['Regular Dining', 'Birthday', 'Anniversary', 'Business Dinner', 'Date Night', 'Family Celebration'].map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-zinc-500 mb-1 block">Celebration Package</label>
            <select value={specialPackage} onChange={(e) => setSpecialPackage(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm">
              <option>None</option>
              <option>Candlelight & Rose Petals</option>
              <option>Birthday Cake & Sparklers</option>
              <option>Private Cabin VIP Setup</option>
            </select>
          </div>
          <textarea
            rows={3}
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Dietary notes or seating preference..."
            className="w-full p-3 rounded-xl bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-sm outline-none"
          />
          <button type="submit" className="w-full py-3.5 rounded-xl btn-chilli font-bold text-sm">
            Confirm Reservation
          </button>
        </div>
      </form>
    </div>
  );
}
