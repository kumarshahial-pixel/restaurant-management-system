import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Utensils,
  PlusCircle,
  FolderKanban,
  Leaf,
  Flame,
  Sparkles,
  CalendarCheck,
  Armchair,
  Trees,
  Lock,
  ShoppingBag,
  CreditCard,
  Tag,
  MessageSquare,
  BarChart3,
  Settings,
  Shield,
  LogOut,
  Bell,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
  Pencil,
  BellRing,
  Headphones,
  QrCode,
  ShieldCheck,
  Menu,
  X,
  Volume2,
  VolumeX,
  CheckCheck,
  Users,
  Gift,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../api/axios';
import DailyMenuManager from '../components/DailyMenuManager';
import AdminOnlineOrders from '../components/AdminOnlineOrders';
import AdminPaymentSettings from '../components/AdminPaymentSettings';
import AdminQrVerification from '../components/AdminQrVerification';
import AdminRevenueAnalytics from '../components/AdminRevenueAnalytics';
import AdminSalesReport from '../components/AdminSalesReport';
import AdminManageFood from '../components/AdminManageFood';
import AdminCustomerInsights from '../components/AdminCustomerInsights';
import AdminPersonalCoupons from '../components/AdminPersonalCoupons';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const SIDEBAR_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'revenue-analytics', label: 'Revenue Analytics', icon: BarChart3 },
  { id: 'online-orders', label: 'Online Orders', icon: BellRing },
  { id: 'qr-verification', label: 'QR Payment Verification', icon: ShieldCheck },
  { id: 'payment-settings', label: 'Payment Settings', icon: QrCode },
  { id: 'foods', label: 'Manage Food', icon: Utensils },
  { id: 'add-food', label: 'Add New Food', icon: PlusCircle },
  { id: 'categories', label: 'Food Categories', icon: FolderKanban },
  { id: 'veg-menu', label: 'Veg Menu', icon: Leaf },
  { id: 'non-veg-menu', label: 'Non-Veg Menu', icon: Flame },
  { id: 'daily-menu', label: 'Daily Menu', icon: Sparkles },
  { id: 'reservations', label: 'Table Reservations', icon: CalendarCheck },
  { id: 'indoor-tables', label: 'Indoor Tables', icon: Armchair },
  { id: 'outdoor-tables', label: 'Outdoor Tables', icon: Trees },
  { id: 'private-cabins', label: 'Private Cabins', icon: Lock },
  { id: 'orders', label: 'All Orders (Quick)', icon: ShoppingBag },
  { id: 'payments', label: 'Payment Management', icon: CreditCard },
  { id: 'support-tickets', label: 'Support Tickets', icon: Headphones },
  { id: 'customers', label: 'Customer Insights', icon: Users },
  { id: 'personal-coupons', label: 'Personalized Coupons', icon: Gift },
  { id: 'coupons', label: 'Public Coupons', icon: Tag },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Restaurant & Delivery Settings', icon: Settings },
  { id: 'staff', label: 'Staff Management', icon: Shield },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const { socket, addToast } = useSocket();
  const navigate = useNavigate();

  const [tab, setTab] = useState('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [preselectedCouponCustomer, setPreselectedCouponCustomer] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));
  const [newOrderIds, setNewOrderIds] = useState(new Set());
  const seenOrderIdsRef = useRef(new Set());
  const initialLoadDoneRef = useRef(false);
  const [supportTickets, setSupportTickets] = useState([]);

  const [analytics, setAnalytics] = useState(null);
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [payments, setPayments] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [staff, setStaff] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [settings, setSettings] = useState({});
  const [notifications, setNotifications] = useState([]);

  const [newCategory, setNewCategory] = useState('');
  const [newTable, setNewTable] = useState({ tableNumber: '', capacity: 4, diningArea: 'Indoor Dining', seatingSubType: '' });
  const [newCoupon, setNewCoupon] = useState({ code: '', discountType: 'percentage', discountValue: 15, minOrderAmount: 299, validUntil: '2027-12-31' });
  const [newStaff, setNewStaff] = useState({ name: '', email: '', phone: '', department: 'Service', role: 'staff' });

  const loadAll = async () => {
    const [an, fd, cat, ord, resv, tbl, pay, cpn, stf, rev, setg, ntf, sup] = await Promise.all([
      api.get('/admin/analytics'),
      api.get('/foods'),
      api.get('/foods/categories'),
      api.get('/orders'),
      api.get('/reservations'),
      api.get('/reservations/tables'),
      api.get('/admin/payments'),
      api.get('/coupons'),
      api.get('/admin/staff'),
      api.get('/reviews'),
      api.get('/admin/settings'),
      api.get('/admin/notifications'),
      api.get('/support'),
    ]);
    setAnalytics(an.data);
    setFoods(fd.data);
    setCategories(cat.data);
    setOrders(ord.data);
    if (!initialLoadDoneRef.current) {
      ord.data.forEach((o) => seenOrderIdsRef.current.add(o._id));
      initialLoadDoneRef.current = true;
    }
    setReservations(resv.data);
    setTables(tbl.data);
    setPayments(pay.data);
    setCoupons(cpn.data);
    setStaff(stf.data);
    setReviews(rev.data);
    setSettings(setg.data);
    setNotifications(ntf.data);
    setSupportTickets(sup.data);
  };

  const playOrderChime = async () => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (ctx.state === 'suspended') {
        setSoundBlocked(true);
        return;
      }
      setSoundBlocked(false);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch {
      setSoundBlocked(true);
    }
  };

  const unlockAudio = async () => {
    setSoundBlocked(false);
    await playOrderChime();
  };

  const requestBrowserNotifPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
  };

  const handleIncomingNewOrder = (order) => {
    if (!order?._id) return;
    if (seenOrderIdsRef.current.has(order._id)) return;
    seenOrderIdsRef.current.add(order._id);

    setOrders((prev) => [order, ...prev.filter((o) => o._id !== order._id)]);
    setNewOrderIds((prev) => new Set(prev).add(order._id));
    playOrderChime();
    addToast(
      `New Order: ${order.orderNumber}`,
      `${order.customerName} • ₹${order.totalAmount} (${order.orderType} • ${order.paymentMethod})`,
      'success'
    );
    api.get('/admin/notifications').then(({ data }) => setNotifications(data)).catch(() => {});
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`Chilli Express: ${order.orderNumber}`, {
          body: `${order.customerName} placed a ₹${order.totalAmount} ${order.orderType} order.`,
        });
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    loadAll();
    // Reliable polling fallback every 30s for serverless deployments without persistent WebSockets
    const poll = setInterval(async () => {
      try {
        const [{ data: latestOrders }, { data: latestAn }, { data: latestNotifs }] = await Promise.all([
          api.get('/orders'),
          api.get('/admin/analytics'),
          api.get('/admin/notifications'),
        ]);
        if (initialLoadDoneRef.current && Array.isArray(latestOrders)) {
          latestOrders.forEach((o) => {
            if (!seenOrderIdsRef.current.has(o._id)) {
              handleIncomingNewOrder(o);
            }
          });
        }
        setOrders(latestOrders);
        setAnalytics(latestAn);
        setNotifications(latestNotifs);
      } catch {
        // ignore transient poll error
      }
    }, 30000);
    return () => clearInterval(poll);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNewOrder = (order) => {
      handleIncomingNewOrder(order);
    };
    const onOrderUpdated = (updated) => {
      setOrders((prev) => prev.map((o) => (o._id === updated._id ? updated : o)));
    };
    const onSupportNew = (ticket) => {
      setSupportTickets((prev) => [ticket, ...prev]);
      addToast('New Support Ticket', `${ticket.customerName} (${ticket.issueCategory})`, 'info');
    };
    const onPaymentNew = (order) => {
      if (order?._id && !seenOrderIdsRef.current.has(order._id)) {
        handleIncomingNewOrder(order);
      } else if (order?._id) {
        addToast('Payment Proof Uploaded', `${order.orderNumber} • ₹${order.totalAmount} (Pending Verification)`, 'info');
        api.get('/admin/notifications').then(({ data }) => setNotifications(data)).catch(() => {});
      }
    };
    socket.on('order:new', onNewOrder);
    socket.on('order:updated', onOrderUpdated);
    socket.on('support:new', onSupportNew);
    socket.on('payment:new', onPaymentNew);
    return () => {
      socket.off('order:new', onNewOrder);
      socket.off('order:updated', onOrderUpdated);
      socket.off('support:new', onSupportNew);
      socket.off('payment:new', onPaymentNew);
    };
  }, [socket, soundEnabled]);

  const handleNavClick = (id) => {
    setMobileMenuOpen(false);
    if (id === 'add-food') {
      navigate('/admin/add-food');
      return;
    }
    setTab(id);
  };

  const renderFoodTable = (list) => {
    const filtered = list.filter((f) => f.name.toLowerCase().includes(searchTerm.toLowerCase()));
    return (
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((f) => (
          <div key={f._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <img src={f.image} alt={f.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-sm truncate">{f.name}</p>
                <p className="text-xs text-zinc-500">
                  {f.halfPrice > 0 ? `Half ₹${f.halfPrice} / Full ₹${f.fullPrice || f.price}` : `₹${f.price}`} • {f.dietaryType}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => navigate(`/admin/add-food?edit=${f._id}`)}
                title="Edit Food Item"
                className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:text-red-600"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={async () => { await api.patch(`/foods/${f._id}/stock`); loadAll(); }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${f.isOutOfStock ? 'bg-red-600 text-white' : 'bg-emerald-500/10 text-emerald-600'}`}
              >
                {f.isOutOfStock ? 'Out' : 'In Stock'}
              </button>
              <button onClick={async () => { await api.delete(`/foods/${f._id}`); loadAll(); }} className="p-1.5 text-zinc-400 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderTablesByArea = (area) => {
    const list = tables.filter((t) => t.diningArea === area);
    return (
      <div className="space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await api.post('/reservations/tables', { ...newTable, diningArea: area });
            setNewTable({ tableNumber: '', capacity: 4, diningArea: area, seatingSubType: '' });
            addToast('Added', `Added ${area} unit`, 'success');
            loadAll();
          }}
          className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-3"
        >
          <input required value={newTable.tableNumber} onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })} placeholder="Number (e.g. IN-105 / CAB-304)" className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
          <input required type="number" value={newTable.capacity} onChange={(e) => setNewTable({ ...newTable, capacity: Number(e.target.value) })} placeholder="Seats" className="w-24 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
          <input value={newTable.seatingSubType} onChange={(e) => setNewTable({ ...newTable, seatingSubType: e.target.value })} placeholder="Sub-type (e.g. Couple Cabin)" className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-xl btn-chilli text-xs font-bold">Add {area}</button>
        </form>

        <div className="grid sm:grid-cols-3 gap-4">
          {list.map((t) => (
            <div key={t._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <div className="flex justify-between font-bold text-sm">
                <span>{t.tableNumber} ({t.capacity} Seats)</span>
                <span className="text-xs text-orange-500">{t.occupancyStatus}</span>
              </div>
              {t.seatingSubType && <p className="text-xs text-zinc-500">{t.seatingSubType}</p>}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={async () => { await api.put(`/reservations/tables/${t._id}`, { isBlocked: !t.isBlocked }); loadAll(); }}
                  className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold ${t.isBlocked ? 'bg-red-600 text-white' : 'bg-zinc-100 dark:bg-zinc-800'}`}
                >
                  {t.isBlocked ? 'Disabled (Enable)' : 'Disable'}
                </button>
                <button
                  onClick={async () => { await api.delete(`/reservations/tables/${t._id}`); loadAll(); }}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#FFF7ED] dark:bg-[#1A110E]">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Collapsible & Mobile-Responsive Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 md:static ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } ${
          collapsed ? 'w-[68px]' : 'w-64'
        } shrink-0 bg-[#2D1B14] text-amber-50/90 border-r border-[#4B3025] flex flex-col transition-all duration-300`}
      >
        <div className="p-3.5 flex items-center justify-between border-b border-[#4B3025]">
          {!collapsed && <Logo light />}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden md:inline-flex p-1.5 rounded-xl hover:bg-[#3E261C] text-amber-200"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-xl hover:bg-[#3E261C] text-amber-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] font-semibold leading-tight transition-colors ${
                  tab === item.id ? 'bg-[#B91C1C] text-white shadow' : 'text-amber-100/80 hover:bg-[#3E261C] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                {item.id === 'online-orders' && newOrderIds.size > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FACC15] text-[#2D1B14] text-[10px] font-extrabold">
                    {newOrderIds.size}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-zinc-800">
          <button
            onClick={() => {
              logout();
              navigate('/admin/login', { replace: true });
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-400 hover:bg-red-950/50 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="h-20 bg-white dark:bg-[#231510] border-b border-[#EAD8C8] dark:border-zinc-800 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700"
              aria-label="Open Admin Menu"
            >
              <Menu className="w-5 h-5 text-[#B91C1C]" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3.5" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dishes, orders..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 text-sm outline-none border border-[#EAD8C8] dark:border-zinc-700"
              />
            </div>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            {soundBlocked && (
              <button
                type="button"
                onClick={unlockAudio}
                className="px-3 py-1.5 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold animate-pulse"
              >
                Enable Sound
              </button>
            )}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700"
              title={soundEnabled ? 'Order Sound On (Click to mute)' : 'Order Sound Muted (Click to enable)'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-600" /> : <VolumeX className="w-4 h-4 text-zinc-400" />}
            </button>
            {notifPerm === 'default' && (
              <button
                type="button"
                onClick={requestBrowserNotifPermission}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-[11px] font-bold hover:border-red-600"
              >
                Enable Alerts
              </button>
            )}

            {/* Notification Bell + Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 hover:border-red-600"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 text-[#2D1B14] dark:text-zinc-200" />
                {notifications.filter((n) => !n.isRead).length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {notifications.filter((n) => !n.isRead).length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white dark:bg-[#231510] border-2 border-[#EAD8C8] dark:border-zinc-700 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-[#2D1B14] text-white flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider">
                      Notifications ({notifications.filter((n) => !n.isRead).length} Unread)
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.patch('/admin/notifications/read-all');
                        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                      }}
                      className="text-[11px] font-bold text-[#FACC15] hover:underline inline-flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#F0E2D6] dark:divide-zinc-800">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-zinc-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={async () => {
                            if (!n.isRead) {
                              api.patch(`/admin/notifications/${n._id}/read`).catch(() => {});
                              setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
                            }
                            setTab('online-orders');
                            setNotifOpen(false);
                          }}
                          className={`p-3.5 cursor-pointer hover:bg-[#FFF8F0] dark:hover:bg-zinc-900 transition-colors ${
                            !n.isRead ? 'bg-amber-50/70 dark:bg-amber-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-extrabold text-[#2D1B14] dark:text-white">{n.title}</p>
                            {!n.isRead && <span className="w-2 h-2 rounded-full bg-red-600 shrink-0 mt-1" />}
                          </div>
                          <p className="text-xs text-[#6B4F43] dark:text-zinc-300 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-extrabold">{user?.name || 'Admin'}</p>
              <p className="text-[10px] font-bold text-red-600 uppercase">Owner • Admin</p>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/admin/login', { replace: true });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer"
              title="Logout from Admin Portal"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="p-6 space-y-6 flex-1 overflow-y-auto">
          {tab === 'overview' && analytics && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Orders', val: analytics.totalOrders, cls: 'text-[#B91C1C]' },
                  { label: "Today's Orders", val: analytics.todayOrders ?? 0, cls: 'text-amber-600' },
                  { label: 'Pending Orders', val: analytics.pendingOrders ?? 0, cls: 'text-orange-600' },
                  { label: 'Confirmed Orders', val: analytics.confirmedOrders ?? 0, cls: 'text-blue-600' },
                  { label: 'Preparing Orders', val: analytics.preparingOrders ?? 0, cls: 'text-purple-600' },
                  { label: 'Delivered Orders', val: analytics.deliveredOrders ?? analytics.completedOrders ?? 0, cls: 'text-emerald-600' },
                  { label: 'Cancelled Orders', val: analytics.cancelledOrders ?? 0, cls: 'text-zinc-500' },
                  { label: 'Total Collected Revenue', val: `₹${Number(analytics.totalRevenue || 0).toLocaleString('en-IN')}`, cls: 'text-[#B91C1C]' },
                  { label: 'Pending QR Payments', val: analytics.pendingQrPayments ?? 0, cls: 'text-amber-600' },
                  { label: 'Verified QR Payments', val: analytics.verifiedQrPayments ?? 0, cls: 'text-emerald-600' },
                ].map((k) => (
                  <div key={k.label} className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm hover:border-[#FACC15] transition-all">
                    <p className="text-sm text-[#6B4F43] dark:text-zinc-400 font-bold">{k.label}</p>
                    <p className={`text-2xl sm:text-3xl font-extrabold mt-2 ${k.cls}`}>{k.val}</p>
                  </div>
                ))}
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                <h3 className="font-extrabold text-lg mb-4">7-Day Revenue Chart</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.revenueChart}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="day" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="revenue" fill="#B91C1C" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {tab === 'revenue-analytics' && <AdminRevenueAnalytics />}

          {tab === 'online-orders' && (
            <AdminOnlineOrders
              orders={orders}
              newOrderIds={newOrderIds}
              soundEnabled={soundEnabled}
              setSoundEnabled={setSoundEnabled}
              onClearNewBadge={() => setNewOrderIds(new Set())}
              onReload={loadAll}
            />
          )}

          {tab === 'qr-verification' && <AdminQrVerification onReloadParent={loadAll} />}

          {tab === 'payment-settings' && <AdminPaymentSettings settings={settings} onSaved={loadAll} />}

          {tab === 'support-tickets' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold">Customer Support Tickets ({supportTickets.length})</h2>
              {supportTickets.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500">
                  No support tickets submitted yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {supportTickets.map((t) => (
                    <div key={t._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap justify-between items-start gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-red-600">{t.issueCategory}</span>
                          {t.orderId && <span className="text-xs font-bold bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">Order: {t.orderId}</span>}
                        </div>
                        <p className="text-xs font-bold">{t.customerName} • {t.email} {t.phone ? `• ${t.phone}` : ''}</p>
                        <p className="text-sm text-zinc-700 dark:text-zinc-300">{t.message}</p>
                      </div>
                      <select
                        value={t.ticketStatus}
                        onChange={async (e) => { await api.patch(`/support/${t._id}/status`, { ticketStatus: e.target.value }); loadAll(); }}
                        className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
                      >
                        {['Open', 'In Progress', 'Resolved', 'Closed'].map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'foods' && <AdminManageFood foods={foods} categories={categories} onRefresh={loadAll} />}
          {tab === 'veg-menu' && renderFoodTable(foods.filter((f) => ['Pure Veg', 'Veg', 'Vegan'].includes(f.dietaryType)))}
          {tab === 'non-veg-menu' && renderFoodTable(foods.filter((f) => f.dietaryType === 'Non-Veg'))}
          {tab === 'customers' && (
            <AdminCustomerInsights
              onIssueCouponForCustomer={(cust) => {
                setPreselectedCouponCustomer(cust);
                setTab('personal-coupons');
              }}
            />
          )}
          {tab === 'personal-coupons' && (
            <AdminPersonalCoupons
              preselectedCustomer={preselectedCouponCustomer}
              onClearPreselected={() => setPreselectedCouponCustomer(null)}
            />
          )}

          {tab === 'categories' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.post('/foods/categories', { name: newCategory });
                  setNewCategory('');
                  loadAll();
                }}
                className="flex gap-3"
              >
                <input required value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="New Category Name" className="px-4 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm" />
                <button type="submit" className="px-5 py-2.5 rounded-xl btn-chilli text-xs font-bold">Add Category</button>
              </form>
              <div className="grid sm:grid-cols-3 gap-3">
                {categories.map((c) => (
                  <div key={c._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center text-sm font-bold">
                    <span>{c.name}</span>
                    <button onClick={async () => { await api.delete(`/foods/categories/${c._id}`); loadAll(); }} className="text-zinc-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'daily-menu' && <DailyMenuManager />}
          {tab === 'indoor-tables' && renderTablesByArea('Indoor Dining')}
          {tab === 'outdoor-tables' && renderTablesByArea('Outdoor Dining')}
          {tab === 'private-cabins' && renderTablesByArea('Private Cabin')}

          {tab === 'reservations' && (
            <div className="space-y-3">
              {reservations.map((r) => (
                <div key={r._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-sm">{r.bookingId} — {r.guestName}</p>
                    <p className="text-xs text-zinc-500">{r.date} | {r.startTime}-{r.endTime} | {r.table?.tableNumber} ({r.diningArea})</p>
                  </div>
                  <select
                    value={r.status}
                    onChange={async (e) => { await api.patch(`/reservations/${r._id}/status`, { status: e.target.value }); loadAll(); }}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
                  >
                    {['Pending', 'Confirmed', 'Seated', 'Completed', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              {orders.map((o) => (
                <div key={o._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <p className="font-extrabold text-red-600">{o.orderNumber} • ₹{o.totalAmount} • <span className="text-xs font-bold text-zinc-600 dark:text-zinc-300">{o.orderType}</span></p>
                    <p className="text-xs text-zinc-500">
                      {o.user?.customerId ? <span className="font-mono font-bold text-[#2D1B14] dark:text-amber-300 mr-1.5">[{o.user.customerId}]</span> : null}
                      {o.customerName} ({o.customerPhone}) • {o.paymentMethod} ({o.paymentStatus})
                      {o.orderType === 'Delivery' && o.deliveryDistanceKm ? ` • ${o.deliveryDistanceKm} KM` : ''}
                    </p>
                  </div>
                  <select
                    value={o.status}
                    onChange={async (e) => { await api.patch(`/orders/${o._id}/status`, { status: e.target.value }); loadAll(); }}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold"
                  >
                    {['Pending', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-3">
              {payments.map((p) => (
                <div key={p._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-sm">₹{p.amount} • {p.method} ({p.status})</p>
                    <p className="text-xs text-zinc-500">{p.user?.name} • {p.order?.orderNumber}</p>
                  </div>
                  {p.status === 'Verified' && (
                    <button onClick={async () => { await api.post(`/admin/payments/${p._id}/refund`); loadAll(); }} className="px-3 py-1.5 rounded-lg bg-red-600/10 text-red-600 text-xs font-bold">
                      Refund
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'coupons' && (
            <div className="space-y-4">
              <form onSubmit={async (e) => { e.preventDefault(); await api.post('/coupons', newCoupon); setNewCoupon({ code: '', discountType: 'percentage', discountValue: 15, minOrderAmount: 299, validUntil: '2027-12-31' }); loadAll(); }} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-3">
                <input required value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} placeholder="Code" className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs uppercase" />
                <select value={newCoupon.discountType} onChange={(e) => setNewCoupon({ ...newCoupon, discountType: e.target.value })} className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs">
                  <option value="percentage">%</option>
                  <option value="flat">Flat ₹</option>
                </select>
                <input required type="number" value={newCoupon.discountValue} onChange={(e) => setNewCoupon({ ...newCoupon, discountValue: Number(e.target.value) })} className="w-24 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
                <button type="submit" className="px-4 py-2 rounded-xl btn-chilli text-xs font-bold">Create Coupon</button>
              </form>
              <div className="grid sm:grid-cols-2 gap-3">
                {coupons.map((c) => (
                  <div key={c._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
                    <span className="font-extrabold text-red-600">{c.code} ({c.discountValue}{c.discountType === 'percentage' ? '%' : '₹'})</span>
                    <button onClick={async () => { await api.delete(`/coupons/${c._id}`); loadAll(); }} className="text-zinc-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <p className="font-bold text-xs">{r.user?.name} • ★ {r.rating}/5</p>
                  <p className="text-sm mt-1">{r.comment}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && <AdminSalesReport />}

          {tab === 'staff' && (
            <div className="space-y-6">
              <form onSubmit={async (e) => { e.preventDefault(); await api.post('/admin/staff', newStaff); setNewStaff({ name: '', email: '', phone: '', department: 'Service', role: 'staff' }); loadAll(); }} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-3">
                <input required value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} placeholder="Staff Name" className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
                <input required type="email" value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} placeholder="Email" className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs" />
                <button type="submit" className="px-4 py-2 rounded-xl btn-chilli text-xs font-bold">Add Staff</button>
              </form>
              <div className="grid sm:grid-cols-2 gap-3">
                {staff.map((s) => (
                  <div key={s._id} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
                    <p className="font-bold">{s.user?.name} ({s.employeeId})</p>
                    <p className="text-zinc-500">{s.department} • {s.user?.email}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={async (e) => { e.preventDefault(); await api.put('/admin/settings', settings); addToast('Saved', 'Settings updated!', 'success'); }}
              className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4"
            >
              <h3 className="font-extrabold text-lg">Restaurant &amp; Delivery Settings</h3>
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div><label className="font-bold text-zinc-500">Address</label><input value={settings.address || ''} onChange={(e) => setSettings({ ...settings, address: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
                <div><label className="font-bold text-zinc-500">Contact Phone</label><input value={settings.contactPhone || ''} onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
                <div><label className="font-bold text-zinc-500">Opening Time</label><input type="time" value={settings.openingTime || '11:00'} onChange={(e) => setSettings({ ...settings, openingTime: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
                <div><label className="font-bold text-zinc-500">Closing Time</label><input type="time" value={settings.closingTime || '21:00'} onChange={(e) => setSettings({ ...settings, closingTime: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
                <div><label className="font-bold text-zinc-500">Delivery Charge (₹)</label><input type="number" value={settings.deliveryCharge ?? 40} onChange={(e) => setSettings({ ...settings, deliveryCharge: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
                <div><label className="font-bold text-zinc-500">10% Discount Threshold (₹)</label><input type="number" value={settings.bulkDiscountThreshold ?? 1500} onChange={(e) => setSettings({ ...settings, bulkDiscountThreshold: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800" /></div>
              </div>
              {Array.isArray(settings.deliverySlabs) && settings.deliverySlabs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="font-bold text-xs uppercase text-zinc-500">Distance Slabs &amp; Minimum Order (₹)</h4>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {settings.deliverySlabs.map((slab, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 text-xs space-y-1">
                        <div className="font-bold">{slab.label} ({slab.minKm}–{slab.maxKm} KM)</div>
                        <input
                          type="number"
                          value={slab.minOrderAmount}
                          onChange={(e) => {
                            const updated = [...settings.deliverySlabs];
                            updated[idx] = { ...updated[idx], minOrderAmount: Number(e.target.value) };
                            setSettings({ ...settings, deliverySlabs: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <button type="submit" className="px-6 py-2.5 rounded-xl btn-chilli text-xs font-bold">Save Settings</button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
