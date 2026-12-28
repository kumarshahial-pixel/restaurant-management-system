import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, RefreshCw, ArrowLeft, Clock } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api/axios';
import Logo from '../components/Logo';

export default function VerifyOtp() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [secondsLeft, setSecondsLeft] = useState(300); // 5 minutes
  const [resendCooldown, setResendCooldown] = useState(30); // 30 seconds
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const inputsRef = useRef([]);

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setResendCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleChange = (idx, val) => {
    const clean = val.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[idx] = '';
      setDigits(next);
      return;
    }
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      const focusIdx = Math.min(pasted.length, 5);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (idx < 5) inputsRef.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!text) return;
    const next = ['', '', '', '', '', ''];
    text.split('').forEach((ch, i) => {
      next[i] = ch;
    });
    setDigits(next);
    inputsRef.current[Math.min(text.length, 5)]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const otp = digits.join('');
    if (otp.length !== 6) {
      setError('Please enter all 6 digits of your OTP.');
      return;
    }
    if (secondsLeft <= 0) {
      setError('OTP has expired. Please click Resend OTP.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-reset-otp', { email, otp });
      setSuccess(data.message || 'OTP verified!');
      setTimeout(() => {
        navigate('/reset-password', {
          state: { email, resetToken: data.resetToken },
          replace: true,
        });
      }, 600);
    } catch (err) {
      setError(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setError('');
    setSuccess('');
    setResending(true);
    try {
      const { data } = await api.post('/auth/resend-reset-otp', { email });
      setSuccess(data.message || 'A new 6-digit OTP has been sent to your email.');
      setDigits(['', '', '', '', '', '']);
      setSecondsLeft(300);
      setResendCooldown(30);
      inputsRef.current[0]?.focus();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to resend OTP.');
    } finally {
      setResending(false);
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
        <div className="text-center space-y-2.5">
          <div className="flex justify-center"><Logo /></div>
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-red-600">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-extrabold text-[#2D1B14] dark:text-white">Verify Email OTP</h1>
          <p className="text-base text-[#6B4F43] dark:text-zinc-300">
            Enter the 6-digit OTP sent to <strong className="text-[#2D1B14] dark:text-white">{email}</strong>
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-sm font-bold px-4 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#E6D5C8] dark:border-zinc-700">
          <Clock className="w-4 h-4 text-red-600" />
          {secondsLeft > 0 ? (
            <span className="text-[#4B362E] dark:text-zinc-200">
              OTP expires in <span className="text-red-600 font-extrabold">{formatTime(secondsLeft)}</span>
            </span>
          ) : (
            <span className="text-red-600">OTP Expired — Please resend a new OTP</span>
          )}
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

        <form onSubmit={handleVerify} className="space-y-6">
          <div className="grid grid-cols-6 gap-2 sm:gap-3" onPaste={handlePaste}>
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => (inputsRef.current[idx] = el)}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="w-full h-14 sm:h-16 text-center text-2xl font-extrabold rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-[#2D1B14] dark:text-white outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
                aria-label={`OTP digit ${idx + 1}`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || secondsLeft <= 0}
            className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
          >
            {loading ? 'Verifying OTP...' : 'Verify & Continue'}
          </button>
        </form>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-sm">
          <button
            type="button"
            onClick={handleResend}
            disabled={resendCooldown > 0 || resending}
            className="inline-flex items-center gap-1.5 font-bold text-red-600 hover:underline disabled:text-zinc-400 disabled:no-underline"
          >
            <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} />
            {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
          </button>

          <Link
            to="/forgot-password"
            className="inline-flex items-center gap-1.5 font-bold text-[#4B362E] dark:text-zinc-300 hover:text-red-600"
          >
            <ArrowLeft className="w-4 h-4" /> Change Email
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
