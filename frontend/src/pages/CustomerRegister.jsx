import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, User, Mail, Phone, Lock, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Logo from '../components/Logo';

export default function CustomerRegister() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [loading, setLoading] = useState(false);

  const checkPhoneAvailability = async (val) => {
    const cleaned = String(val || '').replace(/\s+/g, '');
    if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(cleaned)) {
      setPhoneError('');
      return true;
    }
    try {
      const { data } = await api.get('/auth/check-phone', { params: { phone: cleaned } });
      if (!data.available) {
        setPhoneError(data.message || 'This mobile number is already registered.');
        return false;
      }
      setPhoneError('');
      return true;
    } catch {
      return true;
    }
  };

  const { register } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const validateFields = () => {
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(phone.replace(/\s+/g, ''))) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return false;
    }
    if (phoneError) {
      setError(phoneError);
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return false;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions to continue.');
      return false;
    }
    return true;
  };

  const handleSendOtp = async () => {
    setError('');
    if (!validateFields()) return;
    setSendingOtp(true);
    try {
      const { data } = await api.post('/auth/send-register-otp', {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.replace(/\s+/g, ''),
      });
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 30);
      addToast('OTP Sent', 'Check your email inbox for the 6-digit verification OTP.', 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send verification OTP. Please try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validateFields()) return;

    if (!otpSent) {
      await handleSendOtp();
      return;
    }

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter the 6-digit verification OTP sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const user = await register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.replace(/\s+/g, ''),
        password,
        otp: otp.trim(),
      });
      addToast('Account Created!', `Welcome to Chilli Express, ${user.name}!`, 'success');
      navigate('/');
    } catch (err) {
      const serverMsg = err.response?.data?.message || err.response?.data?.error;
      if (serverMsg) {
        setError(serverMsg);
      } else if (!err.response) {
        setError('Unable to reach the server. Please check your internet connection or try again.');
      } else {
        setError(`Registration failed (HTTP ${err.response.status}). Please try again.`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-10 bg-[#2D1B14]">
      <div className="absolute inset-0 opacity-30">
        <img
          src="https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=80"
          alt="Chilli Express Register"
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
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2D1B14] dark:text-white tracking-tight pt-1">
            Create Account
          </h1>
          <p className="text-base text-[#6B4F43] dark:text-zinc-300 font-medium">
            Join Chilli Express &amp; earn 100 welcome loyalty points
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-1.5 block">Full Name</label>
            <div className="relative">
              <User className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
              <input
                required
                disabled={otpSent}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-1.5 block">Email Address</label>
            <div className="relative">
              <Mail className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
              <input
                required
                disabled={otpSent}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all disabled:opacity-65"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-1.5 block">Mobile Number</label>
            <div className="relative">
              <Phone className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
              <input
                required
                disabled={otpSent}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (phoneError) setPhoneError('');
                }}
                onBlur={() => checkPhoneAvailability(phone)}
                placeholder="10-digit mobile number (e.g. 9876543210)"
                className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all disabled:opacity-65"
              />
            </div>
            {phoneError && <p className="mt-1 text-xs font-bold text-red-600">{phoneError}</p>}
          </div>

          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-1.5 block">Password</label>
            <div className="relative">
              <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
              <input
                required
                disabled={otpSent}
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all disabled:opacity-65"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-4 top-3.5 text-[#785C50] hover:text-red-600"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-1.5 block">Confirm Password</label>
            <div className="relative">
              <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
              <input
                required
                disabled={otpSent}
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all disabled:opacity-65"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-4 top-3.5 text-[#785C50] hover:text-red-600"
                aria-label="Toggle confirm password visibility"
              >
                {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {otpSent && (
            <div className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#FACC15] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-extrabold text-[#2D1B14] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Email Verification OTP
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                  }}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  Change Details
                </button>
              </div>
              <p className="text-xs text-[#6B4F43] dark:text-zinc-300">
                Enter the 6-digit OTP sent to <strong>{email}</strong> (valid for 10 minutes).
              </p>
              <input
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit OTP"
                className="w-full px-4 py-3 rounded-xl bg-white dark:bg-zinc-800 border-2 border-[#EAD8C8] dark:border-zinc-700 text-center text-xl font-mono font-extrabold tracking-[0.4em] outline-none focus:border-red-600"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={cooldown > 0 || sendingOtp}
                  onClick={handleSendOtp}
                  className="text-xs font-extrabold text-red-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {cooldown > 0 ? `Resend OTP in ${cooldown}s` : sendingOtp ? 'Sending...' : 'Resend OTP'}
                </button>
              </div>
            </div>
          )}

          <label className="flex items-start gap-3 text-sm text-[#4B362E] dark:text-zinc-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              disabled={otpSent}
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-1 w-4 h-4 accent-red-600 rounded"
            />
            <span>I agree to the Chilli Express Terms &amp; Conditions and Privacy Policy.</span>
          </label>

          <button
            type="submit"
            disabled={loading || sendingOtp}
            className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
          >
            <UserPlus className="w-5 h-5" />
            {sendingOtp
              ? 'Sending Verification OTP...'
              : loading
              ? 'Verifying & Creating Account...'
              : otpSent
              ? 'Verify OTP & Create Account'
              : 'Send Verification OTP'}
          </button>
        </form>

        <div className="text-center text-base text-[#6B4F43] dark:text-zinc-300">
          Already have an account?{' '}
          <Link to="/login" className="font-extrabold text-red-600 hover:underline inline-flex items-center gap-1">
            Sign In <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
