import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  KeyRound,
  CheckCircle2,
  ShieldAlert,
  ArrowLeft,
  Check,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

const PASSWORD_RULES = [
  { id: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { id: 'upper', label: 'One uppercase letter (A-Z)', test: (pw) => /[A-Z]/.test(pw) },
  { id: 'lower', label: 'One lowercase letter (a-z)', test: (pw) => /[a-z]/.test(pw) },
  { id: 'number', label: 'One number (0-9)', test: (pw) => /[0-9]/.test(pw) },
  { id: 'special', label: 'One special character (!@#$...)', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export default function ChangePassword() {
  const navigate = useNavigate();
  const { addToast } = useSocket();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const passedRules = PASSWORD_RULES.filter((r) => r.test(newPassword)).length;
  const strengthLabel =
    passedRules <= 2 ? 'Weak' : passedRules === 3 ? 'Fair' : passedRules === 4 ? 'Good' : 'Strong';
  const strengthColor =
    passedRules <= 2
      ? 'bg-red-500'
      : passedRules === 3
      ? 'bg-amber-500'
      : passedRules === 4
      ? 'bg-yellow-500'
      : 'bg-emerald-600';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Please fill in all password fields.');
      return;
    }

    if (passedRules < PASSWORD_RULES.length) {
      setError(
        'New password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
      );
      return;
    }

    if (currentPassword === newPassword) {
      setError('New password cannot be the same as your current password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm New Password do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      const msg = data?.message || 'Password updated successfully.';
      setSuccess(msg);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      addToast('Password Updated', msg, 'success');
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Unable to update password. Please check your current password and try again.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      <button
        type="button"
        onClick={() => navigate('/profile')}
        className="inline-flex items-center gap-2 text-sm font-bold text-[#6B4F43] dark:text-zinc-300 hover:text-[#B91C1C] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Profile &amp; Account Settings
      </button>

      <div className="bg-white dark:bg-[#231510] rounded-3xl shadow-xl border-2 border-[#FACC15]/40 overflow-hidden">
        <div className="bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] px-6 sm:px-8 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FACC15] text-[#2D1B14] flex items-center justify-center shrink-0 shadow-md">
              <KeyRound className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Change Password</h1>
              <p className="text-xs sm:text-sm text-amber-100/90">
                Keep your Chilli Express account secure with a strong password
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-semibold flex items-start gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border-2 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-semibold flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Current Password */}
            <div>
              <label
                htmlFor="currentPassword"
                className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block"
              >
                Current Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
                <input
                  id="currentPassword"
                  name="currentPassword"
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full pl-12 pr-12 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-[#9A7B6D] outline-none focus:border-[#B91C1C] focus:ring-4 focus:ring-red-600/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-4 top-3.5 text-[#785C50] hover:text-[#B91C1C]"
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                >
                  {showCurrent ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <label
                htmlFor="newPassword"
                className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block"
              >
                New Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
                <input
                  id="newPassword"
                  name="newPassword"
                  type={showNew ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 chars (A-Z, a-z, 0-9, !@#)"
                  className="w-full pl-12 pr-12 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-[#9A7B6D] outline-none focus:border-[#B91C1C] focus:ring-4 focus:ring-red-600/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-4 top-3.5 text-[#785C50] hover:text-[#B91C1C]"
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                >
                  {showNew ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              {newPassword && (
                <div className="mt-3 space-y-2">
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          passedRules >= lvl ? strengthColor : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400">
                    Password Strength:{' '}
                    <span className="text-[#2D1B14] dark:text-white">{strengthLabel}</span>
                  </p>
                </div>
              )}

              <ul className="mt-3 grid sm:grid-cols-2 gap-1.5 bg-[#FFF8F0] dark:bg-zinc-900/70 p-3.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-800">
                {PASSWORD_RULES.map((rule) => {
                  const ok = rule.test(newPassword);
                  return (
                    <li
                      key={rule.id}
                      className={`text-xs font-semibold flex items-center gap-1.5 ${
                        ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#6B4F43] dark:text-zinc-400'
                      }`}
                    >
                      {ok ? <Check className="w-3.5 h-3.5 shrink-0" /> : <X className="w-3.5 h-3.5 shrink-0 opacity-50" />}
                      <span>{rule.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Confirm New Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="text-sm font-bold text-[#2D1B14] dark:text-zinc-200 mb-2 block"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-[#9A7B6D] absolute left-4 top-3.5" />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full pl-12 pr-12 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#E6D5C8] dark:border-zinc-700 text-base text-[#2D1B14] dark:text-white placeholder:text-[#9A7B6D] outline-none focus:border-[#B91C1C] focus:ring-4 focus:ring-red-600/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-4 top-3.5 text-[#785C50] hover:text-[#B91C1C]"
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="mt-1.5 text-xs font-semibold text-red-600">
                  Passwords do not match.
                </p>
              )}
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl border-2 border-[#E6D5C8] dark:border-zinc-700 text-sm font-bold text-[#2D1B14] dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:flex-1 py-3.5 px-6 rounded-xl btn-chilli font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Updating Password...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
