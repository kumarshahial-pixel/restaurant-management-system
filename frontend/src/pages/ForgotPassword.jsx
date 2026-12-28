import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Send, ArrowLeft, KeyRound } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api/axios';
import Logo from '../components/Logo';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: cleanEmail });
      setSuccess(data.message || 'OTP sent to your registered email address.');
      setTimeout(() => {
        navigate('/verify-otp', { state: { email: cleanEmail } });
      }, 900);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-10 bg-[#2D1B14]">
      <div className="absolute inset-0 opacity-30">
        <img
          src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1600&q=80"
          alt="Chilli Express"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#2D1B14] via-[#7F1D1D]/85 to-[#2D1B14]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 max-w-lg w-full bg-white dark:bg-[#231510] rounded-3xl shadow-2xl border-2 border-[#FACC15]/40 p-8 sm:p-10 space-y-6"
      >
        <div className="text-center space-y-3">
          <div className="flex justify-center"><Logo /></div>
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-center justify-center text-red-600">
            <KeyRound className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-extrabold text-[#2D1B14] dark:text-white">Forgot Password?</h1>
          <p className="text-base text-[#6B4F43] dark:text-zinc-300">
            Enter your registered email address and we&apos;ll send a 6-digit verification OTP to your inbox.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold">
            {error}
          </div>
        )}

        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm font-semibold">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block">
              Registered Email Address
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-4" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
          >
            <Send className="w-5 h-5" />
            {loading ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>

        <div className="text-center pt-2">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-base font-bold text-[#4B362E] dark:text-zinc-300 hover:text-red-600"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Sign In
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
