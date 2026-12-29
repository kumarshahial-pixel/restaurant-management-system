import { useEffect, useState } from 'react';
import { QrCode, Upload, Trash2, Save, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';
import { formatISTDateTime, resolveMediaUrl } from '../utils/dateTime';

export default function AdminPaymentSettings({ settings, onSaved }) {
  const { addToast } = useSocket();
  const upi = settings?.upiPayment || {};

  const [upiId, setUpiId] = useState(upi.upiId || '');
  const [merchantName, setMerchantName] = useState(upi.merchantName || 'Chilli Express');
  const [instructions, setInstructions] = useState(
    upi.instructions ||
      'Scan the UPI QR code using PhonePe, Google Pay, Paytm, or BHIM, complete the payment, and upload your payment screenshot below.'
  );
  const [isEnabled, setIsEnabled] = useState(upi.isEnabled ?? true);
  const [qrFile, setQrFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removeQr, setRemoveQr] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const u = settings?.upiPayment || {};
    setUpiId(u.upiId || '');
    setMerchantName(u.merchantName || 'Chilli Express');
    setInstructions(
      u.instructions ||
        'Scan the UPI QR code using PhonePe, Google Pay, Paytm, or BHIM, complete the payment, and upload your payment screenshot below.'
    );
    setIsEnabled(u.isEnabled ?? true);
    setPreviewUrl('');
    setQrFile(null);
    setRemoveQr(false);
  }, [settings]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      addToast('Invalid File', 'Please upload a JPG, PNG, or WEBP image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast('File Too Large', 'QR code image must be under 5MB.', 'error');
      return;
    }
    setQrFile(file);
    setRemoveQr(false);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('upiId', upiId.trim());
      formData.append('merchantName', merchantName.trim() || 'Chilli Express');
      formData.append('instructions', instructions.trim());
      formData.append('isEnabled', String(isEnabled));
      if (removeQr) formData.append('removeQr', 'true');
      if (qrFile) formData.append('qrCode', qrFile);

      await api.post('/admin/payment-settings/qr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      addToast('Saved', 'UPI QR Payment Settings updated successfully!', 'success');
      setQrFile(null);
      setPreviewUrl('');
      setRemoveQr(false);
      if (onSaved) await onSaved();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Failed to save QR payment settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeQrSrc = removeQr ? '' : previewUrl || resolveMediaUrl(upi.qrCodeUrl);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4 shadow-lg border border-[#FACC15]/30">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <ShieldCheck className="w-3.5 h-3.5" /> Admin Only • Payment Settings
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold mt-1.5">UPI QR Code Payment Settings</h2>
          <p className="text-xs sm:text-sm text-amber-100/90">
            Manage the official Chilli Express UPI QR code, UPI ID, and customer payment instructions
          </p>
        </div>
        {upi.updatedAt && (
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#FACC15]">
              <Clock className="w-3.5 h-3.5" /> Last Updated
            </div>
            <div className="mt-0.5">{formatISTDateTime(upi.updatedAt)}</div>
            {upi.updatedByName && <div className="text-[11px] opacity-80">by {upi.updatedByName}</div>}
          </div>
        )}
      </div>

      {/* Current Active UPI Details Summary */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 grid sm:grid-cols-4 gap-4 text-xs">
        <div>
          <span className="text-[#6B4F43] dark:text-zinc-400 font-bold block">Active UPI ID</span>
          <strong className="text-sm text-red-600">{upi.upiId || 'Not configured'}</strong>
        </div>
        <div>
          <span className="text-[#6B4F43] dark:text-zinc-400 font-bold block">Merchant Name</span>
          <strong className="text-sm text-[#2D1B14] dark:text-white">{upi.merchantName || 'Chilli Express'}</strong>
        </div>
        <div>
          <span className="text-[#6B4F43] dark:text-zinc-400 font-bold block">Checkout Status</span>
          <strong className={`text-sm ${(upi.isEnabled ?? true) && upi.upiId ? 'text-emerald-600' : 'text-amber-600'}`}>
            {(upi.isEnabled ?? true) && upi.upiId ? 'Active' : 'Disabled / Incomplete'}
          </strong>
        </div>
        <div>
          <span className="text-[#6B4F43] dark:text-zinc-400 font-bold block">QR Image</span>
          <strong className={`text-sm ${upi.qrCodeUrl ? 'text-emerald-600' : 'text-red-600'}`}>
            {upi.qrCodeUrl ? 'Uploaded' : 'Not Uploaded (UPI QR Unavailable)'}
          </strong>
        </div>
      </div>

      <form onSubmit={handleSave} className="grid lg:grid-cols-3 gap-6">
        {/* Left: QR Preview & Upload */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
          <h3 className="font-extrabold text-lg flex items-center gap-2">
            <QrCode className="w-5 h-5 text-red-600" /> Restaurant UPI QR Code
          </h3>

          <div className="aspect-square max-w-[260px] mx-auto rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-dashed border-[#EAD8C8] dark:border-zinc-700 flex items-center justify-center overflow-hidden p-4">
            {activeQrSrc ? (
              <img src={activeQrSrc} alt="Restaurant UPI QR Code" className="w-full h-full object-contain rounded-xl" />
            ) : (
              <div className="text-center text-xs text-[#6B4F43] dark:text-zinc-400 space-y-2">
                <QrCode className="w-12 h-12 mx-auto opacity-30" />
                <p>No QR code uploaded yet</p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label className="w-full py-2.5 px-4 rounded-xl bg-[#2D1B14] hover:bg-red-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              {activeQrSrc ? 'Replace QR Code Image' : 'Upload New QR Code'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} className="hidden" />
            </label>

            {activeQrSrc && (
              <button
                type="button"
                onClick={() => {
                  setQrFile(null);
                  setPreviewUrl('');
                  setRemoveQr(true);
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" /> Remove Old QR Code
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 text-center">
            Accepted formats: PNG, JPG, WEBP (Max 5MB)
          </p>
        </div>

        {/* Right: UPI ID & Instructions */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#F0E2D6] dark:border-zinc-800 pb-4">
            <h3 className="font-extrabold text-lg">UPI Details &amp; Instructions</h3>
            <label className="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                className="w-4 h-4 accent-red-600"
              />
              <span>Enable QR Payment at Checkout</span>
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 block mb-1.5">
                Restaurant UPI ID *
              </label>
              <input
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. chilliexpress@okicici"
                className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-bold outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 block mb-1.5">
                Merchant Display Name
              </label>
              <input
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Chilli Express"
                className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm font-bold outline-none focus:border-red-600"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 block mb-1.5">
              Customer Payment Instructions
            </label>
            <textarea
              rows={4}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Instructions shown to customers at checkout..."
              className="w-full p-4 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
            />
          </div>

          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong>Security Notice:</strong> QR payments always remain in <strong>Pending Verification</strong> until an authorized Admin manually checks the bank/UPI account and approves them.
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3.5 rounded-xl btn-chilli font-extrabold text-sm inline-flex items-center gap-2 shadow-lg disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving Settings...' : 'Save Payment Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
