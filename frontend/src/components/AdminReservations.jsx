import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Users,
  Clock,
  Phone,
  Mail,
  Search,
  Pencil,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const STATUS_TABS = ['All', 'Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'];

const statusBadge = (status) => {
  switch (status) {
    case 'Confirmed':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'Pending':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
    case 'Seated':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
    case 'Completed':
      return 'bg-purple-500/15 text-purple-700 dark:text-purple-300';
    case 'Cancelled':
      return 'bg-red-500/15 text-red-700 dark:text-red-300';
    default:
      return 'bg-zinc-500/15 text-zinc-600';
  }
};

export default function AdminReservations({ reservations = [], tables = [], onRefresh }) {
  const { addToast } = useSocket();
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q) {
        const hit =
          (r.bookingId || '').toLowerCase().includes(q) ||
          (r.guestName || '').toLowerCase().includes(q) ||
          (r.guestPhone || '').toLowerCase().includes(q) ||
          (r.guestEmail || '').toLowerCase().includes(q) ||
          (r.table?.tableNumber || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [reservations, statusFilter, search]);

  const updateStatus = async (id, status, extra = {}) => {
    try {
      await api.patch(`/reservations/${id}/status`, { status, ...extra });
      addToast('Reservation Updated', `Status updated to ${status}`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update reservation', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.patch(`/reservations/${editing._id}/status`, {
        status: editing.status,
        tableId: editing.tableId,
        date: editing.date,
        startTime: editing.startTime,
        durationMinutes: Number(editing.durationMinutes),
      });
      addToast('Saved', `Reservation ${editing.bookingId} updated!`, 'success');
      setEditing(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Conflict / Error', err.response?.data?.message || 'Failed to update reservation', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <CalendarCheck className="w-3.5 h-3.5" /> Table &amp; Cabin Bookings
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">Table Reservations</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Accept, reject, assign tables, reschedule, and prevent double bookings
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs text-right">
          <div className="text-amber-200 font-bold">Total Reservations</div>
          <div className="text-xl font-extrabold text-[#FACC15]">{reservations.length}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Booking ID, guest name, phone, email, or table..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                  statusFilter === st
                    ? 'bg-[#B91C1C] text-[#FACC15]'
                    : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
          No reservations found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div
              key={r._id}
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-extrabold text-red-600 text-base">{r.bookingId}</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${statusBadge(r.status)}`}>
                    {r.status}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#2D1B14] text-[#FACC15] text-[11px] font-bold">
                    Table {r.table?.tableNumber || 'Unassigned'} • {r.diningArea}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#2D1B14] dark:text-white flex flex-wrap items-center gap-3">
                  <span>{r.guestName}</span>
                  <span className="text-xs font-normal text-zinc-500 inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {r.guestPhone}
                  </span>
                  <span className="text-xs font-normal text-zinc-500 inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" /> {r.guestEmail}
                  </span>
                </p>
                <p className="text-xs text-[#6B4F43] dark:text-zinc-300 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Clock className="w-3.5 h-3.5 text-red-600" /> {r.date} • {r.startTime} – {r.endTime}
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Users className="w-3.5 h-3.5 text-amber-500" /> {r.guests} Guests
                  </span>
                  {r.occasion && r.occasion !== 'Regular Dining' && (
                    <span className="text-amber-600 dark:text-[#FACC15] font-bold">Occasion: {r.occasion}</span>
                  )}
                </p>
                {r.specialRequests && (
                  <p className="text-[11px] italic text-zinc-500">Note: {r.specialRequests}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {r.status === 'Pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Confirmed')}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Cancelled', { cancelReason: 'Rejected by Admin' })}
                      className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      _id: r._id,
                      bookingId: r.bookingId,
                      status: r.status,
                      tableId: r.table?._id || r.table || '',
                      date: r.date,
                      startTime: r.startTime,
                      durationMinutes: r.durationMinutes || 60,
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-[#2D1B14] text-[#FACC15] text-xs font-extrabold inline-flex items-center gap-1 hover:opacity-90"
                >
                  <Pencil className="w-3.5 h-3.5" /> Assign / Edit
                </button>

                <select
                  aria-label={`Status for ${r.bookingId}`}
                  value={r.status}
                  onChange={(e) => updateStatus(r._id, e.target.value)}
                  className="admin-select px-3 py-2 rounded-xl border text-xs font-bold"
                >
                  {['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit / Reassign Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-700 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">Edit Reservation {editing.bookingId}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Assign Table</label>
                <select
                  value={editing.tableId}
                  onChange={(e) => setEditing({ ...editing, tableId: e.target.value })}
                  className="admin-select w-full px-3 py-2 rounded-xl border text-xs font-bold"
                >
                  {tables.map((t) => (
                    <option key={t._id} value={t._id}>
                      Table {t.tableNumber} ({t.diningArea} • {t.capacity} seats)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-zinc-500 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={editing.date}
                    onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                    className="admin-date w-full px-3 py-2 rounded-xl border text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-zinc-500 block mb-1">Start Time</label>
                  <input
                    type="time"
                    required
                    value={editing.startTime}
                    onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-zinc-500 block mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  className="admin-select w-full px-3 py-2 rounded-xl border text-xs font-bold"
                >
                  {['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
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
