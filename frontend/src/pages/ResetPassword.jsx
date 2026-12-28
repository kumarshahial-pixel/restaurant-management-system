import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, CheckCircle2, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api/axios';
import Logo from '../components/Logo';

const getStrength = (pw) => {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
};

export default function ResetPassword() {
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || '';
  const resetToken = location.state?.resetToken || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!email || !resetToken) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, resetToken, navigate]);

  const strength = getStrength(newPassword);
  const strengthLabel =
    strength <= 2 ? 'Weak' : strength === 3 ? 'Fair' : strength === 4 ? 'Good' : 'Strong';
  const strengthColor =
    strength <= 2 ? 'bg-red-500' : strength === 3 ? 'bg-amber-500' : strength === 4 ? 'bg-yellow-500' : 'bg-emerald-600';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (strength < 5) {
      setError('Password must be at least 8 characters with uppercase, lowercase, number, and special character.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm New Password do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/reset-password', {
        email,
        resetToken,
        newPassword,
        confirmPassword,
      });
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to reset password. Please try again.');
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
        <div className="text-center space-y-2.5">
          <div className="flex justify-center"><Logo /></div>
          {done ? (
            <>
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h1 className="text-3xl font-extrabold text-[#2D1B14] dark:text-white">Password Updated!</h1>
              <p className="text-base text-[#4B362E] dark:text-zinc-300 font-medium">
                Your password has been reset successfully.
              </p>
              <div className="pt-4">
                <Link
                  to="/login"
                  className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center shadow-lg"
                >
                  Go to Login
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-extrabold text-[#2D1B14] dark:text-white pt-1">Reset Password</h1>
              <p className="text-base text-[#6B4F43] dark:text-zinc-300">
                Create a strong new password for <strong className="text-[#2D1B14] dark:text-white">{email}</strong>
              </p>
            </>
          )}
        </div>

        {!done && (
          <>
            {error && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold flex items-start gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-4" />
                  <input
                    required
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 chars (A-Z, a-z, 0-9, !@#)"
                    className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-4 top-3.5 text-[#785C50] hover:text-red-600"
                    aria-label="Toggle new password visibility"
                  >
                    {showNew ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>

                {newPassword && (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 flex-1 rounded-full transition-colors ${
                            strength >= lvl ? strengthColor : 'bg-zinc-200 dark:bg-zinc-800'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">
                      Password Strength: <span className="text-[#2D1B14] dark:text-white">{strengthLabel}</span>
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-4" />
                  <input
                    required
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full pl-12 pr-12 py-3.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-base placeholder:text-[#9A7B6D] outline-none focus:border-red-600 focus:ring-4 focus:ring-red-600/15 transition-all"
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

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base sm:text-lg flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
              >
                {loading ? 'Resetting Password...' : 'Reset Password'}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
