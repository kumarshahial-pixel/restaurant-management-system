import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Award, Copy, Save, User, ShoppingBag, Headphones, KeyRound, LogOut } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Profile() {
  const { user, fetchMe, logout } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useSocket();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || { street: '', city: '', state: '', pincode: '' });
  const [loyalty, setLoyalty] = useState({ points: 0, tier: 'Silver', history: [] });

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAddress(user.address || { street: '', city: '', state: '', pincode: '' });
      api.get('/admin/loyalty/my').then(({ data }) => setLoyalty(data)).catch(() => {});
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    await api.put('/auth/profile', { name, phone, address });
    await fetchMe();
    addToast('Profile Updated', 'Your details have been saved.', 'success');
  };

  if (!user) return <div className="py-20 text-center">Please sign in to view your profile.</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-3 gap-8">
      <div className="space-y-5">
        <div className="p-6 rounded-2xl bg-gradient-to-br from-zinc-950 via-red-950 to-zinc-950 text-white space-y-3 border border-red-900/40">
          <div className="flex items-center justify-between">
            <Award className="w-8 h-8 text-amber-400" />
            <span className="px-3 py-1 rounded-full bg-amber-400 text-zinc-950 text-xs font-extrabold uppercase">
              {loyalty.tier} Member
            </span>
          </div>
          <p className="text-3xl font-extrabold">{loyalty.points} <span className="text-sm font-normal text-zinc-300">Points</span></p>
          <p className="text-xs text-zinc-300">Earn 500 pts for Gold & 1500 pts for Platinum VIP perks.</p>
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

      <form onSubmit={handleSave} className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit">
        <h2 className="text-xl font-extrabold flex items-center gap-2"><User className="w-5 h-5 text-red-600" /> Profile & Delivery Address</h2>
        <div className="grid sm:grid-cols-2 gap-4">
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
    </div>
  );
}
