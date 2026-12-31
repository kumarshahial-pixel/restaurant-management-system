import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  Copy,
  Save,
  User,
  ShoppingBag,
  Headphones,
  KeyRound,
  LogOut,
  Gift,
  Bell,
  CheckCheck,
  IdCard,
  Trash2,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { formatISTDate, formatISTDateTime } from '../utils/dateTime';

export default function Profile() {
  const { user, fetchMe, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToast } = useSocket();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || { street: '', city: '', state: '', pincode: '' });
  const [loyalty, setLoyalty] = useState({ points: 0, tier: 'Silver', history: [] });
  const [myCoupons, setMyCoupons] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activeSection, setActiveSection] = useState(() => searchParams.get('tab') || 'profile');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleSelfDelete = async (e) => {
    e.preventDefault();
    if (!deletePassword) return;
    setDeletingAccount(true);
    try {
      await api.delete('/auth/me', { data: { password: deletePassword } });
      addToast('Account Deleted', 'Your account has been permanently deleted.', 'info');
      logout();
      navigate('/login');
    } catch (err) {
      addToast('Deletion Failed', err.response?.data?.message || 'Could not delete account.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && ['profile', 'coupons', 'notifications'].includes(tabParam)) {
      setActiveSection(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || { street: '', city: '', state: '', pincode: '' });
      api.get('/admin/loyalty/my').then(({ data }) => setLoyalty(data)).catch(() => {});
      api.get('/coupons/my').then(({ data }) => setMyCoupons(Array.isArray(data) ? data : [])).catch(() => {});
      api.get('/admin/notifications').then(({ data }) => setNotifications(Array.isArray(data) ? data : [])).catch(() => {});
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    await api.put('/auth/profile', { name, phone, address });
    await fetchMe();
    addToast('Profile Updated', 'Your details have been saved.', 'success');
  };

  if (!user) return <div className="py-20 text-center">Please sign in to view your profile.</div>;

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const activeCouponsCount = myCoupons.filter((c) => c.computedStatus === 'Active').length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-3 gap-8">
      <div className="space-y-5">
        {/* Permanent Customer ID Card */}
        {user.role === 'customer' && (
          <div className="p-5 rounded-2xl bg-[#2D1B14] text-white border border-[#FACC15]/40 space-y-2 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15] flex items-center gap-1.5">
                <IdCard className="w-4 h-4" /> Permanent Customer ID
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-amber-200 font-bold">
                Verified
              </span>
            </div>
            <div className="flex items-center justify-between bg-black/30 px-3 py-2 rounded-xl border border-white/10">
              <span className="font-mono font-extrabold text-base text-[#FACC15]">
                {user.customerId || 'Assigning...'}
              </span>
              {user.customerId && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(user.customerId);
                    addToast('Copied!', `Customer ID ${user.customerId} copied.`, 'success');
                  }}
                  className="text-xs flex items-center gap-1 text-amber-200 hover:text-white font-bold"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              )}
            </div>
            <p className="text-[11px] text-amber-100/75">
              Your unique Chilli Express ID for loyalty rewards &amp; personal coupons.
            </p>
          </div>
        )}

        <div className="p-6 rounded-2xl bg-gradient-to-br from-zinc-950 via-red-950 to-zinc-950 text-white space-y-3 border border-red-900/40">
          <div className="flex items-center justify-between">
            <Award className="w-8 h-8 text-amber-400" />
            <span className="px-3 py-1 rounded-full bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase">
              {loyalty.tier} Member
            </span>
          </div>
          <p className="text-3xl font-extrabold">{loyalty.points} <span className="text-sm font-normal text-zinc-300">Points</span></p>
          <p className="text-xs text-zinc-300">Earn 500 pts for Gold &amp; 1500 pts for Platinum VIP perks.</p>
          <div className="pt-2 border-t border-white/10">
            <p className="text-[11px] text-zinc-400 uppercase font-bold">Your Referral Code</p>
            <div className="flex items-center justify-between mt-1 bg-black/40 px-3 py-2 rounded-xl">
              <span className="font-mono font-bold text-orange-400">{user.referralCode}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(user.referralCode || '');
                  addToast('Copied!', 'Share this code for +150 bonus points.', 'success');
                }}
                className="text-xs flex items-center gap-1 hover:text-orange-400"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <h3 className="font-bold text-sm">Recent Points Activity</h3>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {loyalty.history.map((h) => (
              <div key={h._id} className="flex justify-between text-xs py-1.5 border-b border-zinc-100 dark:border-zinc-800">
                <span className="text-zinc-600 dark:text-zinc-300">{h.description}</span>
                <span className={`font-bold ${h.points >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {h.points >= 0 ? `+${h.points}` : h.points}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Section Tabs */}
      <div className="md:col-span-2 space-y-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 border ${
              activeSection === 'profile'
                ? 'bg-[#2D1B14] text-[#FACC15] border-[#2D1B14]'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <User className="w-4 h-4" /> My Account
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('coupons')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 border ${
              activeSection === 'coupons'
                ? 'bg-[#2D1B14] text-[#FACC15] border-[#2D1B14]'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <Gift className="w-4 h-4" /> My Coupons
            {activeCouponsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px]">
                {activeCouponsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('notifications')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 border ${
              activeSection === 'notifications'
                ? 'bg-[#2D1B14] text-[#FACC15] border-[#2D1B14]'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <Bell className="w-4 h-4" /> Notifications
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px]">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {activeSection === 'profile' && (
          <form onSubmit={handleSave} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              <User className="w-5 h-5 text-red-600" /> Profile &amp; Delivery Address
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {user.customerId && (
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-zinc-500">Customer ID (Read-Only)</label>
                  <input
                    readOnly
                    disabled
                    value={user.customerId}
                    className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70 text-sm font-mono font-extrabold text-zinc-700 dark:text-amber-300 cursor-not-allowed"
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-zinc-500">Full Name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-500">Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-zinc-500">Street Address</label>
                <input value={address.street || ''} onChange={(e) => setAddress({ ...address, street: e.target.value })} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-500">City</label>
                <input value={address.city || ''} onChange={(e) => setAddress({ ...address, city: e.target.value })} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
              </div>
              <div>
                <label className="text-xs font-bold text-zinc-500">Pincode</label>
                <input value={address.pincode || ''} onChange={(e) => setAddress({ ...address, pincode: e.target.value })} className="w-full mt-1 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
              </div>
            </div>
            <button type="submit" className="px-6 py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700 inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> Save Changes
            </button>

            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap gap-3">
              <Link
                to="/change-password"
                className="px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-bold text-[#2D1B14] dark:text-white hover:border-red-600 inline-flex items-center gap-2"
              >
                <KeyRound className="w-4 h-4 text-red-600" /> Change Password
              </Link>
              <Link
                to="/my-orders"
                className="px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-bold text-[#2D1B14] dark:text-white hover:border-red-600 inline-flex items-center gap-2"
              >
                <ShoppingBag className="w-4 h-4 text-red-600" /> View My Orders
              </Link>
              <Link
                to="/support"
                className="px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-bold text-[#2D1B14] dark:text-white hover:border-red-600 inline-flex items-center gap-2"
              >
                <Headphones className="w-4 h-4 text-red-600" /> Customer Support
              </Link>
              {user.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="px-4 py-2.5 rounded-xl border border-red-500/40 text-red-600 hover:bg-red-600 hover:text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> Delete My Account
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/login', { replace: true });
                }}
                className="px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/70 inline-flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </form>
        )}

        {activeSection === 'coupons' && (
          <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div>
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Gift className="w-5 h-5 text-red-600" /> My Personal Coupons
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Exclusive coupons issued specifically to your account ({user.customerId || user.email}).
              </p>
            </div>

            {myCoupons.length === 0 ? (
              <div className="p-8 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-800/50 text-center space-y-2">
                <Gift className="w-10 h-10 mx-auto text-zinc-400" />
                <p className="text-sm font-bold">No personal coupons yet</p>
                <p className="text-xs text-zinc-500">Keep ordering your favorite dishes to unlock exclusive personal rewards!</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {myCoupons.map((c) => {
                  const badge =
                    c.computedStatus === 'Active'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : c.computedStatus === 'Used'
                      ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                      : c.computedStatus === 'Expired'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-red-500/15 text-red-700 dark:text-red-300';
                  return (
                    <div
                      key={c._id}
                      className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-800/70 border border-[#EAD8C8] dark:border-zinc-700 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-extrabold text-base text-red-600">{c.code}</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${badge}`}>
                          {c.computedStatus}
                        </span>
                      </div>
                      <p className="text-sm font-extrabold">
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% OFF (Up to ₹${c.maxDiscount})`
                          : `Flat ₹${c.discountValue} OFF`}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        Min Order: <strong>₹{c.minOrderAmount}</strong> • Usage: {c.usedCount}/{c.usageLimit}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Valid: {formatISTDate(c.validFrom)} → {formatISTDate(c.validUntil)}
                      </p>
                      {c.computedStatus === 'Active' && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(c.code);
                              addToast('Copied!', `Coupon ${c.code} copied.`, 'success');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#2D1B14] text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" /> Copy Code
                          </button>
                          <Link
                            to="/checkout"
                            className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                          >
                            Use at Checkout
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeSection === 'notifications' && (
          <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Bell className="w-5 h-5 text-red-600" /> My Notifications
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await api.patch('/admin/notifications/read-all');
                    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                  }}
                  className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1"
                >
                  <CheckCheck className="w-4 h-4" /> Mark All Read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">No notifications yet.</p>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => {
                      if (!n.isRead) {
                        api.patch(`/admin/notifications/${n._id}/read`).catch(() => {});
                        setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
                      }
                      if (n.type === 'coupon') setActiveSection('coupons');
                    }}
                    className={`p-4 rounded-2xl border cursor-pointer transition-colors ${
                      !n.isRead
                        ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                        : 'bg-[#FFF8F0] dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-extrabold">{n.title}</p>
                      {!n.isRead && <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">NEW</span>}
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">{n.message}</p>
                    <p className="text-[10px] text-zinc-400 mt-1">{formatISTDateTime(n.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => !deletingAccount && setShowDeleteModal(false)}>
          <form
            onSubmit={handleSelfDelete}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#231510] border-2 border-red-500/40 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-extrabold text-lg text-red-600 flex items-center gap-2">
              <Trash2 className="w-5 h-5" /> Permanently Delete Your Account?
            </h3>
            <p className="text-xs sm:text-sm text-[#4B362E] dark:text-zinc-300 leading-relaxed">
              This action is permanent and cannot be undone. Your personal data will be erased, existing sessions will be invalidated, and past orders/bookings will be anonymized for financial audit compliance.
            </p>
            <div>
              <label className="text-xs font-bold block mb-1">Confirm Current Password</label>
              <input
                type="password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingAccount}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-60"
              >
                {deletingAccount ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
