import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Logo from '../components/Logo';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email.trim(), password, 'admin');
      addToast('Admin Authenticated', `Welcome back, ${user.name}!`, 'success');
      navigate('/admin');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid Admin credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-zinc-950 text-white">
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-zinc-900 rounded-3xl border border-red-900/40 p-8 shadow-2xl space-y-6"
      >
        <div className="text-center space-y-2">
          <div className="flex justify-center"><Logo light /></div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600/20 text-red-400 text-[11px] font-bold uppercase tracking-widest mt-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Owner & Admin Portal
          </span>
          <h1 className="text-2xl font-extrabold">Admin Sign In</h1>
          <p className="text-xs text-zinc-400">Restricted to CHILLI EXPRESS Administrators</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-zinc-400 mb-1 block">Admin Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@chilliexpress.in" className="w-full px-4 py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-sm outline-none focus:border-red-500" />
          </div>
          <div>
            <label className="text-xs font-bold text-zinc-400 mb-1 block">Password</label>
            <div className="relative">
              <input required type={showPass ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full px-4 pr-11 py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-sm outline-none focus:border-red-500" />
              <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-3 text-zinc-400">
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full py-3.5 rounded-xl btn-chilli font-bold text-sm">
            {loading ? 'Verifying...' : 'Access Admin Dashboard'}
          </button>
        </form>

        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Customer Login
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
