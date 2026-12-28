import { useEffect, useState } from 'react';
import { Flame, ChefHat, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

export default function KitchenDashboard() {
  const [orders, setOrders] = useState([]);
  const { socket, addToast } = useSocket();

  const loadOrders = () => {
    api.get('/orders').then(({ data }) => {
      setOrders(data.filter((o) => !['Completed', 'Cancelled'].includes(o.status)));
    });
  };

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = () => {
      addToast('New Kitchen Order!', 'A new order has arrived in the kitchen.', 'info');
      loadOrders();
    };
    socket.on('order:new', onNew);
    socket.on('order:updated', loadOrders);
    return () => {
      socket.off('order:new', onNew);
      socket.off('order:updated', loadOrders);
    };
  }, [socket]);

  const updateStatus = async (id, status) => {
    await api.patch(`/orders/${id}/status`, { status });
    addToast('Kitchen Updated', `Order marked as ${status}`, 'success');
    loadOrders();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="p-6 rounded-3xl bg-gradient-to-r from-zinc-950 via-red-950 to-zinc-950 text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ChefHat className="w-9 h-9 text-orange-400" />
          <div>
            <h1 className="text-2xl font-extrabold">Live Kitchen Display System (KDS)</h1>
            <p className="text-xs text-zinc-300">Real-time order queue, customizations & cooking instructions</p>
          </div>
        </div>
        <span className="px-4 py-2 rounded-xl bg-red-600 text-xs font-extrabold">{orders.length} Active Tickets</span>
      </div>

      {orders.length === 0 ? (
        <div className="p-16 text-center rounded-3xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
          All caught up! No pending kitchen tickets.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {orders.map((o) => (
            <div key={o._id} className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border-2 border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-lg text-red-600">{o.orderNumber}</span>
                  <span className="px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-600 text-xs font-bold">{o.status}</span>
                </div>
                <p className="text-xs text-zinc-500 font-semibold">
                  {o.orderType} {o.tableNumber ? `• Table ${o.tableNumber}` : ''} • {new Date(o.createdAt).toLocaleTimeString('en-IN')}
                </p>

                <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  {o.items.map((it, idx) => (
                    <div key={idx} className="text-sm">
                      <p className="font-bold">
                        {it.quantity}x {it.name}
                      </p>
                      {it.customizations?.length > 0 && (
                        <p className="text-xs text-orange-500">
                          {it.customizations.map((c) => `${c.name}: ${c.option}`).join(' | ')}
                        </p>
                      )}
                      {it.specialInstructions && (
                        <p className="text-xs text-red-500 italic">Instr: {it.specialInstructions}</p>
                      )}
                    </div>
                  ))}
                </div>

                {o.specialInstructions && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 text-xs font-semibold">
                    Order Note: {o.specialInstructions}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                {['Placed', 'Confirmed'].includes(o.status) && (
                  <button onClick={() => updateStatus(o._id, 'Preparing')} className="col-span-2 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
                    <Flame className="w-4 h-4" /> Accept & Start Preparing
                  </button>
                )}
                {o.status === 'Preparing' && (
                  <button onClick={() => updateStatus(o._id, 'Ready')} className="col-span-2 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Mark Ready
                  </button>
                )}
                {o.status === 'Ready' && (
                  <button onClick={() => updateStatus(o._id, 'Completed')} className="col-span-2 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-700 text-white text-xs font-extrabold">
                    Mark Served / Completed
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
