import { useEffect, useState } from 'react';
import { ClipboardCheck, Users, Sparkles, Utensils } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function StaffDashboard() {
  const { user } = useAuth();
  const { addToast } = useSocket();
  const [staffList, setStaffList] = useState([]);
  const [tables, setTables] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [orders, setOrders] = useState([]);

  const loadAll = async () => {
    const [s, t, r, o] = await Promise.all([
      api.get('/admin/staff'),
      api.get('/reservations/tables'),
      api.get('/reservations'),
      api.get('/orders'),
    ]);
    setStaffList(s.data);
    setTables(t.data);
    setReservations(r.data);
    setOrders(o.data.filter((x) => !['Completed', 'Cancelled'].includes(x.status)));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateTable = async (id, payload) => {
    await api.put(`/reservations/tables/${id}`, payload);
    addToast('Table Updated', 'Table status updated in real time.', 'success');
    loadAll();
  };

  const updateResStatus = async (id, status) => {
    await api.patch(`/reservations/${id}/status`, { status });
    addToast('Reservation Updated', `Guest marked as ${status}.`, 'success');
    loadAll();
  };

  const updateTask = async (staffId, taskId, status) => {
    await api.patch(`/admin/staff/${staffId}/tasks/${taskId}`, { status });
    loadAll();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="p-6 rounded-3xl bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-orange-400">Restaurant Staff Panel</span>
          <h1 className="text-2xl font-extrabold mt-1">Welcome, {user?.name}</h1>
        </div>
        <span className="px-4 py-2 rounded-xl bg-red-600 text-xs font-bold">On Duty • Floor & Service</span>
      </div>

      {/* Tasks */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <h2 className="font-extrabold text-lg flex items-center gap-2"><ClipboardCheck className="w-5 h-5 text-red-600" /> Assigned Tasks</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {staffList.flatMap((st) =>
            (st.tasks || []).map((task) => (
              <div key={task._id} className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">{task.title}</p>
                  <p className="text-xs text-zinc-500">{task.description} {task.tableNumber ? `• ${task.tableNumber}` : ''}</p>
                </div>
                <select
                  value={task.status}
                  onChange={(e) => updateTask(st._id, task._id, e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-bold"
                >
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Table Occupancy & Cleaning */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
        <h2 className="font-extrabold text-lg flex items-center gap-2"><Sparkles className="w-5 h-5 text-orange-500" /> Table Status & Cleaning</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tables.map((t) => (
            <div key={t._id} className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex justify-between font-bold text-sm">
                <span>{t.tableNumber}</span>
                <span className="text-xs text-zinc-500">{t.diningArea}</span>
              </div>
              <select
                value={t.occupancyStatus}
                onChange={(e) => updateTable(t._id, { occupancyStatus: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold"
              >
                {['Available', 'Occupied', 'Reserved', 'Cleaning'].map((s) => <option key={s}>{s}</option>)}
              </select>
              <select
                value={t.cleaningStatus}
                onChange={(e) => updateTable(t._id, { cleaningStatus: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold"
              >
                {['Clean', 'Needs Cleaning', 'Cleaning In Progress'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* Reservations Arrival Check-in */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><Users className="w-5 h-5 text-red-600" /> Guest Arrivals</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {reservations.map((r) => (
              <div key={r._id} className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold">{r.guestName} ({r.bookingId})</p>
                  <p className="text-zinc-500">{r.date} {r.startTime} • Table {r.table?.tableNumber} ({r.guests} guests)</p>
                </div>
                <div className="flex gap-1.5">
                  {r.status === 'Confirmed' && (
                    <button onClick={() => updateResStatus(r._id, 'Seated')} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">
                      Seat Guest
                    </button>
                  )}
                  {r.status === 'Seated' && (
                    <button onClick={() => updateResStatus(r._id, 'Completed')} className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-bold">
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><Utensils className="w-5 h-5 text-orange-500" /> Active Orders to Serve</h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {orders.map((o) => (
              <div key={o._id} className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold">{o.orderNumber} ({o.orderType} {o.tableNumber})</p>
                  <p className="text-zinc-500">{o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-red-600/10 text-red-600 font-bold">{o.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
