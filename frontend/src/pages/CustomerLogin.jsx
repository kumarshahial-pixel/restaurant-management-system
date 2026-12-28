import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Shield, Lock, Mail, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Logo from '../components/Logo';

export default function CustomerLogin() {
  const [identifier, setIdentifier] = useState(() => localStorage.getItem('chilli_remember') || '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(Boolean(localStorage.getItem('chilli_remember')));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim()) {
      setError('Please enter your registered email address or mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      if (remember) localStorage.setItem('chilli_remember', identifier.trim());
      else localStorage.removeItem('chilli_remember');

      addToast('Welcome to Chilli Express!', `Signed in as ${user.name}`, 'success');
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'staff') navigate('/staff');
      else if (user.role === 'kitchen') navigate('/kitchen');
      else navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email/phone or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-10 bg-[#2D1B14]">
      <div className="absolute inset-0 opacity-30">
        <img
          src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1600&q=80"
          alt="Chilli Express Restaurant"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#2D1B14] via-[#7F1D1D]/85 to-[#2D1B14]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 max-w-lg w-full bg-white dark:bg-[#231510] rounded-3xl shadow-2xl border-2 border-[#FACC15]/40 p-8 sm:p-10 space-y-7"
      >
        <div className="text-center space-y-3">
          <div className="flex justify-center"><Logo /></div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2D1B14] dark:text-white tracking-tight pt-1">
            Customer Sign In
          </h1>
          <p className="text-base text-[#6B4F43] dark:text-zinc-300 font-medium">
            Sign in to explore the menu, order food &amp; track deliveries
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block">
              Email Address or Mobile Number
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-4" />
              <input
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com or 9128666600"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block">
              Password
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-4" />
              <input
                required
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-4 top-3.5 text-[#785C50] hover:text-red-600 p-0.5"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm pt-1">
            <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-[#4B362E] dark:text-zinc-300">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="font-bold text-red-600 hover:text-red-700 hover:underline">
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
          >
            <LogIn className="w-5 h-5" />
            {loading ? 'Signing In...' : 'Login to Chilli Express'}
          </button>
        </form>

        <div className="text-center text-base text-[#6B4F43] dark:text-zinc-300">
          New to Chilli Express?{' '}
          <Link to="/register" className="font-extrabold text-red-600 hover:underline inline-flex items-center gap-1">
            Create New Account <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="pt-5 border-t border-[#E6D5C8] dark:border-zinc-800 flex justify-center">
          <Link
            to="/admin/login"
            className="py-2.5 px-5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#E6D5C8] dark:border-zinc-700 hover:border-red-500 text-sm font-bold text-[#2D1B14] dark:text-zinc-200 flex items-center justify-center gap-2 transition-colors"
          >
            <Shield className="w-4 h-4 text-red-600" /> Admin Portal Login
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
