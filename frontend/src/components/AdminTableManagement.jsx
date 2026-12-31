import { useMemo, useState } from 'react';
import {
  Armchair,
  Trees,
  Lock,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Users,
  Clock,
  Phone,
  Mail,
  CalendarCheck,
  Search,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const SUBSECTIONS = [
  {
    id: 'Indoor Dining',
    label: 'Indoor Tables',
    icon: Armchair,
    placeholder: 'e.g. IN-105',
    subPlaceholder: 'e.g. Plush AC 4-Seater',
    accent: 'from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C]',
  },
  {
    id: 'Outdoor Dining',
    label: 'Outdoor Tables',
    icon: Trees,
    placeholder: 'e.g. OUT-205',
    subPlaceholder: 'e.g. Garden Courtyard',
    accent: 'from-[#1B3B2B] via-[#14532D] to-[#166534]',
  },
  {
    id: 'Private Cabin',
    label: 'Private Cabins',
    icon: Lock,
    placeholder: 'e.g. CAB-305',
    subPlaceholder: 'e.g. Family / Couple Cabin',
    accent: 'from-[#3B1B2B] via-[#581C87] to-[#7E22CE]',
  },
];

const OCCUPANCY_OPTIONS = ['Available', 'Occupied', 'Reserved', 'Cleaning'];
const BOOKING_FILTERS = ['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled', 'All'];

const occupancyBadge = (status, isAvailable, isBlocked) => {
  if (isBlocked || !isAvailable) return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
  switch (status) {
    case 'Available':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'Occupied':
      return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
    case 'Reserved':
      return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30';
    case 'Cleaning':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-zinc-500/15 text-zinc-600 border-zinc-500/30';
  }
};

export default function AdminTableManagement({ tables = [], reservations = [], onRefresh }) {
  const { addToast } = useSocket();
  const [activeArea, setActiveArea] = useState('Indoor Dining');
  const [bookingFilter, setBookingFilter] = useState('Pending');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const [newForm, setNewForm] = useState({
    tableNumber: '',
    capacity: 4,
    seatingSubType: '',
  });
  const [editingTable, setEditingTable] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const activeMeta = SUBSECTIONS.find((s) => s.id === activeArea) || SUBSECTIONS[0];

  const areaTables = useMemo(
    () => tables.filter((t) => t.diningArea === activeArea),
    [tables, activeArea]
  );

  const areaReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations.filter((r) => {
      const rArea = r.diningArea || r.table?.diningArea;
      if (rArea !== activeArea) return false;
      if (bookingFilter !== 'All' && r.status !== bookingFilter) return false;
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
  }, [reservations, activeArea, bookingFilter, search]);

  const stats = useMemo(() => {
    const total = areaTables.length;
    const available = areaTables.filter(
      (t) => !t.isBlocked && t.isAvailable !== false && t.occupancyStatus === 'Available'
    ).length;
    const occupied = areaTables.filter((t) => t.occupancyStatus === 'Occupied').length;
    const reserved = areaTables.filter((t) => t.occupancyStatus === 'Reserved').length;

    const areaAllBookings = reservations.filter((r) => (r.diningArea || r.table?.diningArea) === activeArea);
    const pendingBookings = areaAllBookings.filter((r) => r.status === 'Pending').length;
    const confirmedBookings = areaAllBookings.filter((r) => r.status === 'Confirmed').length;

    return { total, available, occupied, reserved, pendingBookings, confirmedBookings };
  }, [areaTables, reservations, activeArea]);

  const handleAddTable = async (e) => {
    e.preventDefault();
    if (!newForm.tableNumber.trim()) return;
    setSaving(true);
    try {
      await api.post('/reservations/tables', {
        tableNumber: newForm.tableNumber.trim(),
        capacity: Number(newForm.capacity) || 4,
        diningArea: activeArea,
        seatingSubType: newForm.seatingSubType.trim(),
        isAvailable: true,
        occupancyStatus: 'Available',
      });
      addToast('Added', `${activeMeta.label.slice(0, -1)} ${newForm.tableNumber.trim()} added.`, 'success');
      setNewForm({ tableNumber: '', capacity: 4, seatingSubType: '' });
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to add table/cabin', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingTable) return;
    setSaving(true);
    try {
      await api.put(`/reservations/tables/${editingTable._id}`, {
        tableNumber: editingTable.tableNumber.trim(),
        capacity: Number(editingTable.capacity) || 1,
        seatingSubType: editingTable.seatingSubType || '',
        isAvailable: Boolean(editingTable.isAvailable),
        occupancyStatus: editingTable.occupancyStatus,
        isBlocked: Boolean(editingTable.isBlocked),
      });
      addToast('Updated', `${editingTable.tableNumber} updated.`, 'success');
      setEditingTable(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update table/cabin', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (tableId, patch, label) => {
    try {
      await api.put(`/reservations/tables/${tableId}`, patch);
      addToast('Updated', label || 'Table status updated.', 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update table', 'error');
    }
  };

  const handleDeleteTable = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/reservations/tables/${deleteTarget._id}`);
      addToast('Deleted', `${deleteTarget.tableNumber} removed.`, 'info');
      setDeleteTarget(null);
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to delete table', 'error');
    }
  };

  const updateBookingStatus = async (id, status, cancelReason = '') => {
    try {
      await api.patch(`/reservations/${id}/status`, {
        status,
        ...(cancelReason ? { cancelReason } : {}),
      });
      addToast('Booking Updated', `Booking marked as ${status}.`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to update booking', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Subsection Selector */}
      <div className={`p-5 rounded-3xl bg-gradient-to-r ${activeMeta.accent} text-white shadow-lg border border-[#FACC15]/30 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
              <CalendarCheck className="w-3.5 h-3.5" /> Table Management
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">{activeMeta.label}</h2>
            <p className="text-xs sm:text-sm text-amber-100/90">
              Manage tables/cabins, capacity, live occupancy, and approve or cancel bookings for {activeMeta.label}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SUBSECTIONS.map((sub) => {
              const Icon = sub.icon;
              const isActive = sub.id === activeArea;
              const count = tables.filter((t) => t.diningArea === sub.id).length;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setActiveArea(sub.id)}
                  className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                    isActive
                      ? 'bg-[#FACC15] text-[#2D1B14] shadow-lg'
                      : 'bg-white/10 text-white hover:bg-white/20 border border-white/20'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{sub.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${isActive ? 'bg-[#2D1B14] text-[#FACC15]' : 'bg-black/25'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subsection KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'Total Units', val: stats.total },
            { label: 'Available', val: stats.available },
            { label: 'Occupied', val: stats.occupied },
            { label: 'Reserved', val: stats.reserved },
            { label: 'Pending Bookings', val: stats.pendingBookings },
            { label: 'Confirmed Bookings', val: stats.confirmedBookings },
          ].map((k) => (
            <div key={k.label} className="px-3 py-2 rounded-2xl bg-white/10 border border-white/15">
              <div className="text-[11px] text-amber-100/80 font-semibold">{k.label}</div>
              <div className="text-xl font-extrabold text-[#FACC15]">{k.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Table / Cabin Form */}
      <form
        onSubmit={handleAddTable}
        className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3"
      >
        <h3 className="font-extrabold text-sm flex items-center gap-2">
          <Plus className="w-4 h-4 text-red-600" /> Add New {activeMeta.label.slice(0, -1)}
        </h3>
        <div className="grid sm:grid-cols-4 gap-3">
          <input
            required
            value={newForm.tableNumber}
            onChange={(e) => setNewForm({ ...newForm, tableNumber: e.target.value })}
            placeholder={activeMeta.placeholder}
            className="px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
          <input
            required
            type="number"
            min="1"
            max="30"
            value={newForm.capacity}
            onChange={(e) => setNewForm({ ...newForm, capacity: Number(e.target.value) })}
            placeholder="Capacity (Seats)"
            className="px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
          <input
            value={newForm.seatingSubType}
            onChange={(e) => setNewForm({ ...newForm, seatingSubType: e.target.value })}
            placeholder={activeMeta.subPlaceholder}
            className="px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs sm:text-sm outline-none focus:border-red-600"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-xl btn-chilli text-xs sm:text-sm font-extrabold disabled:opacity-60"
          >
            {saving ? 'Adding...' : `Add to ${activeMeta.label}`}
          </button>
        </div>
      </form>

      {/* Tables / Cabins Grid */}
      <div className="space-y-3">
        <h3 className="font-extrabold text-base">{activeMeta.label} Inventory ({areaTables.length})</h3>
        {areaTables.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
            No {activeMeta.label.toLowerCase()} added yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {areaTables.map((t) => (
              <div
                key={t._id}
                className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-base flex items-center gap-2">
                      <span>{t.tableNumber}</span>
                      <span className="text-xs font-semibold text-zinc-500">({t.capacity} Seats)</span>
                    </div>
                    {t.seatingSubType && (
                      <p className="text-xs text-[#6B4F43] dark:text-zinc-400">{t.seatingSubType}</p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${occupancyBadge(
                      t.occupancyStatus,
                      t.isAvailable !== false,
                      t.isBlocked
                    )}`}
                  >
                    {t.isBlocked ? 'Disabled' : t.isAvailable === false ? 'Unavailable' : t.occupancyStatus}
                  </span>
                </div>

                {/* Quick Occupancy Selector */}
                <div className="flex flex-wrap gap-1.5">
                  {OCCUPANCY_OPTIONS.map((occ) => (
                    <button
                      key={occ}
                      type="button"
                      onClick={() =>
                        handleQuickUpdate(
                          t._id,
                          { occupancyStatus: occ, isAvailable: occ === 'Available' },
                          `${t.tableNumber} marked ${occ}`
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        t.occupancyStatus === occ
                          ? 'bg-[#B91C1C] text-[#FACC15]'
                          : 'bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {occ}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-[#F3E4D8] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingTable({
                        _id: t._id,
                        tableNumber: t.tableNumber,
                        capacity: t.capacity,
                        seatingSubType: t.seatingSubType || '',
                        isAvailable: t.isAvailable !== false,
                        occupancyStatus: t.occupancyStatus || 'Available',
                        isBlocked: Boolean(t.isBlocked),
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1 hover:border-red-600"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleQuickUpdate(
                        t._id,
                        { isBlocked: !t.isBlocked, isAvailable: t.isBlocked },
                        `${t.tableNumber} ${t.isBlocked ? 'enabled' : 'disabled'}`
                      )
                    }
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
                      t.isBlocked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                    }`}
                  >
                    {t.isBlocked ? 'Enable' : 'Disable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(t)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600"
                    title="Delete Table/Cabin"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subsection Bookings */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-extrabold text-base">{activeMeta.label} Bookings ({areaReservations.length})</h3>
          <div className="flex flex-wrap gap-1.5">
            {BOOKING_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setBookingFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                  bookingFilter === st
                    ? 'bg-[#B91C1C] text-[#FACC15]'
                    : 'bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#9A7B6D] absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${activeMeta.label.toLowerCase()} bookings by ID, guest name, phone, email, or table...`}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-xs sm:text-sm outline-none focus:border-red-600"
          />
        </div>

        {areaReservations.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-center text-sm text-zinc-500">
            No {bookingFilter === 'All' ? '' : bookingFilter.toLowerCase()} bookings for {activeMeta.label}.
          </div>
        ) : (
          <div className="space-y-3">
            {areaReservations.map((r) => (
              <div
                key={r._id}
                className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-sm text-red-600">{r.bookingId}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      {r.status}
                    </span>
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">
                      Table {r.table?.tableNumber || 'Pending'}
                    </span>
                  </div>
                  <div className="font-extrabold text-sm">{r.guestName}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6B4F43] dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {r.guestPhone}</span>
                    <span className="inline-flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {r.guestEmail}</span>
                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {r.date} | {r.startTime} - {r.endTime}</span>
                    <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {r.guests} Guests</span>
                  </div>
                  {r.specialRequests && (
                    <p className="text-xs text-orange-600 dark:text-orange-400 font-semibold">
                      Note: {r.specialRequests}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {r.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(r._id, 'Confirmed')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(r._id, 'Cancelled', 'Rejected by Admin')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {r.status === 'Confirmed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(r._id, 'Seated')}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
                      >
                        Mark Seated
                      </button>
                      <button
                        type="button"
                        onClick={() => updateBookingStatus(r._id, 'Cancelled', 'Cancelled by Admin')}
                        className="px-3.5 py-2 rounded-xl border border-red-500/40 text-red-600 text-xs font-extrabold hover:bg-red-600/10"
                      >
                        Cancel Booking
                      </button>
                    </>
                  )}
                  {r.status === 'Seated' && (
                    <button
                      type="button"
                      onClick={() => updateBookingStatus(r._id, 'Completed')}
                      className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold"
                    >
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Table Modal */}
      {editingTable && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setEditingTable(null)}>
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg">Edit {editingTable.tableNumber}</h3>
              <button type="button" onClick={() => setEditingTable(null)} className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold block mb-1">Table / Cabin Number</label>
                <input
                  required
                  value={editingTable.tableNumber}
                  onChange={(e) => setEditingTable({ ...editingTable, tableNumber: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Capacity (Seats)</label>
                <input
                  required
                  type="number"
                  min="1"
                  max="30"
                  value={editingTable.capacity}
                  onChange={(e) => setEditingTable({ ...editingTable, capacity: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Seating Sub-Type</label>
                <input
                  value={editingTable.seatingSubType}
                  onChange={(e) => setEditingTable({ ...editingTable, seatingSubType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Occupancy Status</label>
                <select
                  value={editingTable.occupancyStatus}
                  onChange={(e) => setEditingTable({ ...editingTable, occupancyStatus: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm"
                >
                  {OCCUPANCY_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={editingTable.isAvailable}
                  onChange={(e) => setEditingTable({ ...editingTable, isAvailable: e.target.checked })}
                />
                Available for online booking
              </label>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditingTable(null)} className="flex-1 py-2.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl btn-chilli text-xs font-extrabold">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setDeleteTarget(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-extrabold text-lg text-red-600">Delete {deleteTarget.tableNumber}?</h3>
            <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
              This will permanently remove <strong>{deleteTarget.tableNumber}</strong> from {activeMeta.label}.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="flex-1 py-2.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold">
                Cancel
              </button>
              <button type="button" onClick={handleDeleteTable} className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-extrabold">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
