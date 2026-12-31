import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  Tag,
  Award,
  CreditCard,
  Banknote,
  MapPin,
  Truck,
  Store,
  AlertTriangle,
  Percent,
  QrCode,
  Upload,
  Copy,
  RefreshCw,
  Navigation,
  Download,
  Clock,
  Smartphone,
  ExternalLink,
  CheckCircle2,
  ArrowLeft,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { resolveMediaUrl } from '../utils/dateTime';

const DRAFT_KEY = 'chilli_checkout_draft';

const readDraft = () => {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export default function Checkout() {
  const { cartItems, subtotal, clearCart, tableNumber } = useCart();
  const { user, fetchMe } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialDraft = readDraft();

  const [orderType, setOrderType] = useState(initialDraft.orderType || (tableNumber ? 'Table-QR' : 'Delivery'));
  const [tbl, setTbl] = useState(initialDraft.tbl || tableNumber || '');
  const [customerName, setCustomerName] = useState(initialDraft.customerName || user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(initialDraft.customerPhone || user?.phone || '');
  const [address, setAddress] = useState(
    initialDraft.address || {
      street: user?.address?.street || '',
      city: user?.address?.city || 'Patna',
      state: user?.address?.state || 'Bihar',
      pincode: user?.address?.pincode || '801304',
      lat: null,
      lng: null,
    }
  );
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState('');

  const [deliveryInfo, setDeliveryInfo] = useState({
    origin: 'Chilli Express, New Bypass Road, NH-30A, Daniyawan, Patna, Bihar, India',
    destination: '',
    coords: null,
    distanceKm: 1.2,
    estimatedMinutes: 25,
    slabLabel: '00–02 KM',
    minOrderRequired: 199,
    deliveryCharge: 40,
    bulkDiscount: 0,
    isDeliverable: true,
    meetsMinOrder: true,
    message: '',
    razorpayConfigured: true,
    deliveryTimeLabel: '11 AM to 9 PM',
  });
  const [checkingDelivery, setCheckingDelivery] = useState(false);

  const [couponCode, setCouponCode] = useState(initialDraft.couponCode || '');
  const [couponDiscount, setCouponDiscount] = useState(initialDraft.couponDiscount || 0);
  const [appliedCouponInfo, setAppliedCouponInfo] = useState(initialDraft.appliedCouponInfo || null);
  const [commonCoupons, setCommonCoupons] = useState([]);
  const [myPersonalCoupons, setMyPersonalCoupons] = useState([]);
  const [redeemPoints, setRedeemPoints] = useState(Boolean(initialDraft.redeemPoints));
  const [paymentMethod, setPaymentMethod] = useState(initialDraft.paymentMethod || 'UPI');
  const [instructions, setInstructions] = useState(initialDraft.instructions || '');
  const [pendingOrderId, setPendingOrderId] = useState(initialDraft.pendingOrderId || '');
  const [settings, setSettings] = useState({ gstPercent: 0, deliveryCharge: 40, upiPayment: {} });
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [clientPaymentRef] = useState(() => `CE-PAY-${Date.now().toString().slice(-6)}`);

  const [activeUpiSession, setActiveUpiSession] = useState(null); // { order, upiPayment }
  const [selectedUpiApp, setSelectedUpiApp] = useState('');
  const [upiLaunchNote, setUpiLaunchNote] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(
    () => `CE-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  const [captcha, setCaptcha] = useState({ captchaId: '', svgDataUrl: '' });
  const [captchaInput, setCaptchaInput] = useState('');
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadCaptcha = async () => {
    setLoadingCaptcha(true);
    try {
      const { data } = await api.get('/orders/captcha');
      setCaptcha({ captchaId: data.captchaId, svgDataUrl: data.svgDataUrl });
      setCaptchaInput('');
    } catch {
      // ignore transient
    } finally {
      setLoadingCaptcha(false);
    }
  };

  useEffect(() => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          orderType,
          tbl,
          customerName,
          customerPhone,
          address,
          couponCode,
          couponDiscount,
          appliedCouponInfo,
          redeemPoints,
          paymentMethod,
          instructions,
          pendingOrderId,
        })
      );
    } catch {
      // ignore storage quota
    }
  }, [
    orderType,
    tbl,
    customerName,
    customerPhone,
    address,
    couponCode,
    couponDiscount,
    appliedCouponInfo,
    redeemPoints,
    paymentMethod,
    instructions,
    pendingOrderId,
  ]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    api.get('/admin/settings').then(({ data }) => {
      if (data) {
        setSettings(data);
        const qrOk = (data?.upiPayment?.isEnabled ?? true) && Boolean(data?.upiPayment?.qrCodeUrl) && Boolean(data?.upiPayment?.upiId);
        if (!qrOk) setPaymentMethod('COD');
      }
    }).catch(() => {});
    api.get('/coupons/public').then(({ data }) => {
      if (Array.isArray(data)) setCommonCoupons(data);
    }).catch(() => {});
    api.get('/coupons/my').then(({ data }) => {
      if (Array.isArray(data)) {
        setMyPersonalCoupons(data.filter((c) => c.computedStatus === 'Active'));
      }
    }).catch(() => {});
    loadCaptcha();
  }, [user, navigate]);

  const stepParam = searchParams.get('step');
  const urlOrderId = searchParams.get('orderId');

  useEffect(() => {
    if (stepParam !== 'payment') {
      setActiveUpiSession(null);
      return;
    }
    if (urlOrderId && (!activeUpiSession || activeUpiSession.order?._id !== urlOrderId)) {
      api
        .get(`/orders/${urlOrderId}/upi-details`)
        .then(({ data }) => {
          if (data?.order?.paymentStatus === 'Paid') {
            clearCart();
            sessionStorage.removeItem(DRAFT_KEY);
            navigate(`/order-confirmation/${data.order._id}`, { replace: true });
            return;
          }
          setActiveUpiSession({ order: data.order, upiPayment: data.upiPayment });
        })
        .catch(() => {
          navigate('/checkout', { replace: true });
        });
    }
  }, [stepParam, urlOrderId]);

  const checkDelivery = async () => {
    setCheckingDelivery(true);
    try {
      const { data } = await api.post('/orders/calculate-delivery', {
        address,
        pincode: address.pincode,
        subtotal,
        orderType,
      });
      setDeliveryInfo(data);
    } catch {
      // ignore transient error
    } finally {
      setCheckingDelivery(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      checkDelivery();
    }, 350);
    return () => clearTimeout(timer);
  }, [orderType, address.pincode, address.street, address.city, address.lat, address.lng, subtotal, user]);

  const handleUseCurrentLocation = () => {
    setLocationNote('');
    if (!window.isSecureContext) {
      setLocationNote('Location access requires a secure HTTPS connection (or localhost). Please enter your delivery address manually.');
      return;
    }
    if (!navigator.geolocation) {
      setLocationNote('Geolocation is not supported by your browser. Please enter your address manually.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const { data } = await api.post('/orders/reverse-geocode', {
            lat: latitude,
            lng: longitude,
          });
          setAddress((prev) => ({
            ...prev,
            street: data.street || prev.street || '',
            city: data.city || '',
            state: data.state || '',
            pincode: data.pincode || '',
            lat: latitude,
            lng: longitude,
          }));
          setLocationNote('Current location detected! Please review and edit the address fields below if needed.');
        } catch (revErr) {
          setAddress((prev) => ({ ...prev, lat: latitude, lng: longitude }));
          setLocationNote(
            revErr.response?.data?.message ||
              'GPS coordinates captured, but readable address lookup failed. Please enter your street, city, state, and PIN code manually.'
          );
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === 1) {
          setLocationNote('Location permission was denied. Please allow location access in browser settings or enter your delivery address manually.');
        } else if (geoErr.code === 2) {
          setLocationNote('Your GPS location is currently unavailable. Please enter your delivery address manually.');
        } else if (geoErr.code === 3) {
          setLocationNote('Location request timed out. Please try again or enter your delivery address manually.');
        } else {
          setLocationNote('Unable to detect current location. Please enter your delivery address manually.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleDownloadQr = async () => {
    const qrSrc = resolveMediaUrl(activeUpiSession?.upiPayment?.qrCodeUrl || settings?.upiPayment?.qrCodeUrl);
    if (!qrSrc) return;
    try {
      const resp = await fetch(qrSrc);
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ChilliExpress-${activeUpiSession?.order?.orderNumber || 'UPI'}-QR.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(qrSrc, '_blank', 'noreferrer');
    }
  };

  const handleLaunchUpiApp = (appName, deepLink) => {
    setSelectedUpiApp(appName);
    setUpiLaunchNote('');
    if (!deepLink) {
      setUpiLaunchNote(`Unable to launch ${appName}. Please scan the restaurant UPI QR code below or pay using UPI ID.`);
      return;
    }
    try {
      window.location.href = deepLink;
      setTimeout(() => {
        setUpiLaunchNote(
          `Opened ${appName} for ₹${activeUpiSession?.upiPayment?.exactAmount}. If you are on a desktop or the app did not open, scan the restaurant UPI QR code below with any UPI app, then optionally upload your payment screenshot.`
        );
      }, 900);
    } catch {
      setUpiLaunchNote(`Could not open ${appName} automatically. Please scan the restaurant UPI QR code below.`);
    }
  };

  const handleConfirmUpiOrder = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (uploadingProof || !activeUpiSession?.order?._id) return;
    setUploadingProof(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('idempotencyKey', idempotencyKey);
      if (selectedUpiApp) formData.append('upiAppSelected', selectedUpiApp);
      if (paymentScreenshot) formData.append('paymentScreenshot', paymentScreenshot);

      const { data } = await api.post(`/orders/${activeUpiSession.order._id}/confirm`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      clearCart();
      sessionStorage.removeItem(DRAFT_KEY);
      setPendingOrderId('');
      await fetchMe();
      addToast(
        'Order Confirmed!',
        `Order ${data.order.orderNumber} submitted. Payment status: Pending Verification.`,
        'success'
      );
      navigate(`/order-confirmation/${data.order._id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm order.');
    } finally {
      setUploadingProof(false);
    }
  };

  const pointsDiscount = redeemPoints ? Math.min(user?.loyaltyPoints || 0, Math.floor(subtotal * 0.2)) : 0;
  const bulkDiscount = orderType === 'Delivery' ? deliveryInfo.bulkDiscount || 0 : 0;
  const totalDiscount = bulkDiscount + couponDiscount + pointsDiscount;
  const taxableAmount = Math.max(0, subtotal - totalDiscount);
  const gst = Math.round((taxableAmount * (settings.gstPercent || 0)) / 100);
  const delivery = orderType === 'Delivery' ? Number(deliveryInfo.deliveryCharge ?? settings.deliveryCharge ?? 40) : 0;
  const grandTotal = Math.max(1, Math.round(taxableAmount + gst + delivery));

  const applyCoupon = async (codeOverride) => {
    const codeToApply = (typeof codeOverride === 'string' ? codeOverride : couponCode).trim().toUpperCase();
    if (!codeToApply) return;
    setError('');
    try {
      const { data } = await api.post('/coupons/validate', { code: codeToApply, subtotal });
      setCouponCode(data.coupon.code);
      setCouponDiscount(data.discount);
      setAppliedCouponInfo(data.coupon);
      addToast('Coupon Applied!', `Saved ₹${data.discount} with ${data.coupon.code}`, 'success');
    } catch (err) {
      setCouponDiscount(0);
      setAppliedCouponInfo(null);
      setError(err.response?.data?.message || 'Invalid coupon');
    }
  };

  const removeCoupon = () => {
    setCouponCode('');
    setCouponDiscount(0);
    setAppliedCouponInfo(null);
    setError('');
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const cleanPhone = customerPhone.replace(/\s+/g, '');
    if (!/^(\+91)?[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (orderType === 'Delivery') {
      if (!address.street.trim() || !/^\d{6}$/.test(address.pincode.trim())) {
        setError('Please enter a valid delivery street address and 6-digit PIN code.');
        return;
      }
      if (!deliveryInfo.isDeliverable || !deliveryInfo.meetsMinOrder) {
        setError(deliveryInfo.message || 'Minimum order requirement not met for your delivery distance.');
        return;
      }
    }

    if (!captcha.captchaId || !captchaInput.trim()) {
      setError('Please enter the CAPTCHA verification code.');
      return;
    }

    setLoading(true);
    try {
      const isCod = paymentMethod === 'COD';
      const formData = new FormData();
      formData.append('items', JSON.stringify(cartItems));
      formData.append('orderType', orderType);
      formData.append('tableNumber', tbl);
      formData.append('deliveryAddress', JSON.stringify(address));
      formData.append('couponCode', couponDiscount > 0 ? couponCode : '');
      formData.append('loyaltyPointsToRedeem', String(pointsDiscount));
      formData.append('paymentMethod', paymentMethod);
      formData.append('specialInstructions', instructions);
      formData.append('customerName', customerName);
      formData.append('customerPhone', cleanPhone);
      formData.append('captchaId', captcha.captchaId);
      formData.append('captchaInput', captchaInput.trim());
      formData.append('submitOrder', 'true');
      formData.append('idempotencyKey', idempotencyKey);
      if (!isCod) {
        if (utrNumber.trim()) formData.append('utrNumber', utrNumber.trim());
        if (selectedUpiApp) formData.append('upiAppSelected', selectedUpiApp);
        if (paymentScreenshot) formData.append('paymentScreenshot', paymentScreenshot);
      }

      const { data } = await api.post('/orders', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      clearCart();
      sessionStorage.removeItem(DRAFT_KEY);
      setPendingOrderId('');
      await fetchMe();
      addToast(
        'Order Confirmed!',
        isCod
          ? `Order ${data.order.orderNumber} placed via COD.`
          : `Order ${data.order.orderNumber} placed! Payment status: Pending Verification.`,
        'success'
      );
      navigate(`/order-confirmation/${data.order._id}`, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order');
      loadCaptcha();
    } finally {
      setLoading(false);
    }
  };

  if (stepParam === 'payment' && activeUpiSession) {
    const { order, upiPayment } = activeUpiSession;
    const upiApps = [
      { id: 'Google Pay', label: 'Google Pay (GPay)', color: 'bg-blue-600 hover:bg-blue-700', link: upiPayment?.appLinks?.gpay },
      { id: 'PhonePe', label: 'PhonePe', color: 'bg-purple-700 hover:bg-purple-800', link: upiPayment?.appLinks?.phonepe },
      { id: 'Paytm', label: 'Paytm', color: 'bg-sky-600 hover:bg-sky-700', link: upiPayment?.appLinks?.paytm },
      { id: 'BHIM UPI', label: 'BHIM UPI', color: 'bg-orange-600 hover:bg-orange-700', link: upiPayment?.appLinks?.bhim },
      { id: 'Other UPI', label: 'Other UPI Apps', color: 'bg-[#2D1B14] hover:bg-red-700', link: upiPayment?.appLinks?.other },
    ];

    return (
      <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-10 space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 text-xs sm:text-sm font-extrabold text-[#2D1B14] dark:text-white hover:border-red-600 shadow-xs"
          >
            <ArrowLeft className="w-4 h-4 text-red-600" /> Back to Checkout
          </button>
          <span className="text-[11px] text-[#6B4F43] dark:text-zinc-400 font-semibold">
            Your cart &amp; address are saved if you go back
          </span>
        </div>

        <div className="rounded-3xl bg-white dark:bg-[#231510] border-2 border-[#FACC15]/60 shadow-2xl overflow-hidden">
          <div className="p-6 sm:p-8 bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
                Pending Verification
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">Complete Your UPI Payment</h1>
              <p className="text-xs sm:text-sm text-amber-100 mt-1">
                Order ID: <strong>{order.orderNumber}</strong> &bull; Ref: <strong>{upiPayment?.paymentRef}</strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase text-amber-200 font-bold">Exact Amount Payable</p>
              <p className="text-3xl sm:text-4xl font-extrabold text-[#FACC15]">₹{upiPayment?.exactAmount}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-8">
            {error && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 text-red-700 dark:text-red-300 text-sm font-bold">
                {error}
              </div>
            )}

            {/* Mobile UPI App Selection */}
            <div className="space-y-3">
              <h2 className="text-lg font-extrabold flex items-center gap-2 text-[#2D1B14] dark:text-white">
                <Smartphone className="w-5 h-5 text-red-600" /> Pay via UPI App (Mobile)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {upiApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleLaunchUpiApp(app.id, app.link)}
                    className={`${app.color} text-white p-3.5 rounded-2xl font-extrabold text-xs flex flex-col items-center justify-center gap-2 shadow-md transition-transform hover:-translate-y-0.5`}
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span className="text-center">{app.label}</span>
                  </button>
                ))}
              </div>
              {upiLaunchNote && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs font-semibold text-amber-900 dark:text-amber-200">
                  {upiLaunchNote}
                </div>
              )}
            </div>

            {/* Official Admin-Uploaded Restaurant QR Code */}
            <div className="grid md:grid-cols-2 gap-6 items-center p-5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800">
              <div className="bg-white p-5 rounded-2xl border border-[#EAD8C8] flex flex-col items-center justify-center text-center space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#2D1B14]">
                  {upiPayment?.merchantName || 'Chilli Express'}
                </p>
                {upiPayment?.qrCodeUrl ? (
                  <img
                    src={resolveMediaUrl(upiPayment.qrCodeUrl)}
                    alt="Official Restaurant UPI QR Code"
                    className="w-44 h-44 sm:w-52 sm:h-52 object-contain rounded-xl"
                  />
                ) : (
                  <div className="w-44 h-44 sm:w-52 sm:h-52 flex flex-col items-center justify-center text-xs text-red-600 font-bold p-4 border border-dashed border-red-300 rounded-xl">
                    <QrCode className="w-8 h-8 mb-2 opacity-50" />
                    UPI QR payment is currently unavailable.
                  </div>
                )}
                <p className="text-sm font-extrabold text-[#2D1B14]">
                  Pay Exact Amount: <span className="text-red-600">₹{upiPayment?.exactAmount}</span>
                </p>
                {upiPayment?.qrCodeUrl && (
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="px-4 py-2 rounded-xl bg-[#2D1B14] hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download QR
                  </button>
                )}
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-bold uppercase text-[#785C50] block">Restaurant UPI ID</span>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <code className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-[#EAD8C8] dark:border-zinc-700 font-extrabold text-xs sm:text-sm text-red-600 break-all">
                      {upiPayment?.upiId}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(upiPayment?.upiId || '');
                        addToast('Copied', 'UPI ID copied to clipboard!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#2D1B14] text-white hover:bg-red-700 font-bold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                  </div>
                </div>

                <div><strong>Order ID:</strong> {order.orderNumber}</div>
                <div><strong>Payment Ref:</strong> {upiPayment?.paymentRef}</div>
                <p className="text-[#4B362E] dark:text-zinc-300 leading-relaxed">{upiPayment?.instructions}</p>

                <div className="p-3 rounded-xl bg-amber-100/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-bold">
                  Payment status remains <strong>Pending Verification</strong> until our Admin verifies the actual transaction in the restaurant&apos;s bank/UPI account.
                </div>
              </div>
            </div>

            {/* Screenshot Proof Upload (Optional) & Final Order Confirmation */}
            <form onSubmit={handleConfirmUpiOrder} className="space-y-4 pt-2 border-t border-[#EAD8C8] dark:border-zinc-800">
              <div className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs space-y-1.5">
                <p className="font-extrabold text-sm text-[#2D1B14] dark:text-white">Final Order Summary</p>
                <div className="flex justify-between">
                  <span>Subtotal ({order.items?.length || 0} items)</span>
                  <span className="font-bold">₹{order.subtotal}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Discount</span>
                    <span>-₹{order.discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charge</span>
                  <span className="font-bold">{order.orderType !== 'Delivery' ? '₹0' : `₹${order.deliveryCharge}`}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[#EAD8C8] dark:border-zinc-800 text-sm font-extrabold">
                  <span>Total Payable</span>
                  <span className="text-red-600">₹{order.totalAmount}</span>
                </div>
              </div>

              <h3 className="text-base font-extrabold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" /> Upload Payment Screenshot (Optional)
              </h3>
              <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                Uploading a screenshot is optional. Your order will only be submitted to Chilli Express when you click <strong>Confirm Order / Place Order</strong> below.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <label className="px-5 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-dashed border-red-400 text-xs font-extrabold flex items-center gap-2 cursor-pointer hover:bg-red-50 dark:hover:bg-zinc-800">
                  <Upload className="w-4 h-4 text-red-600" />
                  <span>{paymentScreenshot ? 'Replace Screenshot' : 'Choose Payment Screenshot (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setPaymentScreenshot(file);
                      setScreenshotPreview(URL.createObjectURL(file));
                    }}
                    className="hidden"
                  />
                </label>

                {screenshotPreview && (
                  <div className="flex items-center gap-3">
                    <img src={screenshotPreview} alt="Preview" className="w-20 h-20 rounded-xl object-cover border-2 border-emerald-500" />
                    <span className="text-xs font-bold text-emerald-600">{paymentScreenshot?.name}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploadingProof}
                  className="px-7 py-4 rounded-xl btn-chilli font-extrabold text-sm sm:text-base inline-flex items-center gap-2 shadow-lg disabled:opacity-50"
                >
                  <ShieldCheck className="w-5 h-5" />
                  {uploadingProof ? 'Confirming Order...' : `Confirm Order / Place Order • ₹${order.totalAmount}`}
                </button>
                <button
                  type="button"
                  disabled={uploadingProof}
                  onClick={() => navigate('/checkout')}
                  className="px-5 py-3.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-extrabold inline-flex items-center gap-1.5 hover:border-red-600"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Checkout
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="py-20 text-center space-y-4">
        <p className="text-lg font-bold text-[#6B4F43] dark:text-zinc-400">Your cart is empty.</p>
        <button onClick={() => navigate('/menu')} className="px-6 py-3 rounded-xl btn-chilli font-bold text-sm">
          Browse Chilli Express Menu
        </button>
      </div>
    );
  }

  const deliveryBlocked = orderType === 'Delivery' && (!deliveryInfo.isDeliverable || !deliveryInfo.meetsMinOrder);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2D1B14] dark:text-white">Checkout</h1>
        <p className="text-sm text-[#6B4F43] dark:text-zinc-400 mt-1">
          Chilli Express &bull; New Bypass Road, NH-30A, Daniyawan (Patna) &bull; Delivery: {deliveryInfo.deliveryTimeLabel}
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border-2 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-bold">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Order Mode & Contact */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-5 shadow-sm">
            <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">1. Order Mode &amp; Contact Details</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: 'Delivery', label: 'Home Delivery', icon: Truck },
                { id: 'Takeaway', label: 'Store Pickup', icon: Store },
                { id: 'Dine-In', label: 'Dine-In', icon: MapPin },
                { id: 'Table-QR', label: 'Table-QR', icon: MapPin },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => setOrderType(id)}
                  className={`py-3 px-3 rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1.5 transition-all ${
                    orderType === id
                      ? 'bg-[#B91C1C] text-white border-[#B91C1C] shadow'
                      : 'bg-[#FFF8F0] dark:bg-zinc-900 border-[#EAD8C8] dark:border-zinc-700 text-[#2D1B14] dark:text-zinc-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">Full Name</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">Mobile Number</label>
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                />
              </div>
            </div>

            {(orderType === 'Dine-In' || orderType === 'Table-QR') && (
              <input
                required
                value={tbl}
                onChange={(e) => setTbl(e.target.value)}
                placeholder="Table Number (e.g. IN-102)"
                className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
              />
            )}

            {orderType === 'Delivery' && (
              <div className="space-y-4 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#2D1B14] dark:text-white">Delivery Location</h3>
                    <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                      Origin: Chilli Express, New Bypass Road, NH-30A, Daniyawan, Patna, Bihar
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseCurrentLocation}
                    className="px-4 py-2 rounded-xl bg-[#2D1B14] hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow disabled:opacity-50"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#FACC15]" />
                    {locating ? 'Detecting Location...' : 'Use My Current Location'}
                  </button>
                </div>

                {locationNote && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    {locationNote}
                  </div>
                )}

                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">
                      House No., Street, Landmark *
                    </label>
                    <input
                      required
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value, lat: null, lng: null })}
                      placeholder="House/Street, Landmark near NH-30A, Daniyawan..."
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">City *</label>
                    <input
                      required
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value, lat: null, lng: null })}
                      placeholder="City (e.g. Patna)"
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">State *</label>
                    <input
                      required
                      value={address.state}
                      onChange={(e) => setAddress({ ...address, state: e.target.value, lat: null, lng: null })}
                      placeholder="State (e.g. Bihar)"
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">PIN Code *</label>
                    <input
                      required
                      maxLength={6}
                      value={address.pincode}
                      onChange={(e) =>
                        setAddress({ ...address, pincode: e.target.value.replace(/\D/g, ''), lat: null, lng: null })
                      }
                      placeholder="6-digit PIN (e.g. 801304)"
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                {/* Interactive Map Preview when coordinates are available */}
                {(address.lat || deliveryInfo.coords?.lat) && (
                  <div className="rounded-2xl overflow-hidden border border-[#EAD8C8] dark:border-zinc-700 h-44 bg-zinc-100 dark:bg-zinc-900">
                    {(() => {
                      const mapLat = address.lat || deliveryInfo.coords.lat;
                      const mapLng = address.lng || deliveryInfo.coords.lng;
                      const bbox = `${mapLng - 0.01},${mapLat - 0.01},${mapLng + 0.01},${mapLat + 0.01}`;
                      return (
                        <iframe
                          title="Selected Delivery Location Map"
                          className="w-full h-full border-0"
                          loading="lazy"
                          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${mapLat},${mapLng}`}
                        />
                      );
                    })()}
                  </div>
                )}

                {/* Road Distance & Minimum Order Status Box */}
                <div
                  className={`p-4 rounded-xl border-2 text-sm space-y-2 ${
                    deliveryBlocked
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
                    <span className="flex items-center gap-1.5">
                      {deliveryBlocked ? <AlertTriangle className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                      {checkingDelivery
                        ? 'Calculating road distance...'
                        : deliveryInfo.distanceKm !== null
                        ? `Road Distance: ${deliveryInfo.distanceKm} KM (${deliveryInfo.slabLabel})`
                        : 'Road Distance Unavailable'}
                    </span>
                    {deliveryInfo.isDeliverable && (
                      <span>Min Order: ₹{deliveryInfo.minOrderRequired}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
                    {deliveryInfo.estimatedMinutes && deliveryInfo.isDeliverable && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> Est. Delivery: ~{deliveryInfo.estimatedMinutes} mins
                      </span>
                    )}
                    {deliveryInfo.isDeliverable && deliveryInfo.deliveryCharge !== null && (
                      <span>Delivery Charge: ₹{deliveryInfo.deliveryCharge}</span>
                    )}
                  </div>
                  <p className="text-xs font-semibold">{deliveryInfo.message}</p>
                </div>
              </div>
            )}

            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Special cooking instructions (less spicy, extra chutney, etc.)"
              className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
            />
          </div>

          {/* 2. Coupons & Loyalty */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
            <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white flex items-center gap-2">
              <Tag className="w-5 h-5 text-red-600" /> 2. Offers, Coupons &amp; Loyalty
            </h2>
            {orderType === 'Delivery' && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs font-bold text-[#2D1B14] dark:text-amber-200 flex items-center gap-2">
                <Percent className="w-4 h-4 text-red-600 shrink-0" />
                {subtotal >= 1500
                  ? `Flat 10% Home Delivery Discount Applied: -₹${bulkDiscount}`
                  : `Add ₹${1500 - subtotal} more on Home Delivery to unlock Flat 10% OFF!`}
              </div>
            )}

            {commonCoupons.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#6B4F43] dark:text-amber-300">
                  Available Common Coupons
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {commonCoupons.map((c) => {
                    const eligible = subtotal >= (c.minOrderAmount || 0);
                    const isApplied = couponDiscount > 0 && couponCode.toUpperCase() === c.code;
                    return (
                      <div
                        key={c._id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isApplied
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500'
                            : 'bg-[#FFF8F0] dark:bg-zinc-900 border-[#EAD8C8] dark:border-zinc-700'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-xs text-red-600">{c.code}</p>
                          <p className="text-[11px] font-semibold text-[#2D1B14] dark:text-zinc-200 truncate">
                            {c.discountType === 'percentage'
                              ? `${c.discountValue}% OFF (max ₹${c.maxDiscount})`
                              : `₹${c.discountValue} OFF`}{' '}
                            • Min ₹{c.minOrderAmount}
                          </p>
                          <p className="text-[10px] text-[#6B4F43] dark:text-zinc-400">
                            Exp: {new Date(c.validUntil).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!eligible}
                          onClick={() => (isApplied ? removeCoupon() : applyCoupon(c.code))}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40 shrink-0 ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#2D1B14] hover:bg-red-700 text-white'
                          }`}
                        >
                          {isApplied ? 'Applied ✓' : eligible ? 'Apply' : `Min ₹${c.minOrderAmount}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {myPersonalCoupons.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#6B4F43] dark:text-amber-300">
                  Your Personal Coupons
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {myPersonalCoupons.map((c) => {
                    const eligible = subtotal >= (c.minOrderAmount || 0);
                    const isApplied = couponDiscount > 0 && couponCode.toUpperCase() === c.code;
                    return (
                      <div
                        key={c._id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isApplied
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500'
                            : 'bg-[#FFF8F0] dark:bg-zinc-900 border-[#FACC15]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-xs text-red-600">{c.code}</p>
                          <p className="text-[11px] font-semibold text-[#2D1B14] dark:text-zinc-200 truncate">
                            {c.discountType === 'percentage'
                              ? `${c.discountValue}% OFF (max ₹${c.maxDiscount})`
                              : `₹${c.discountValue} OFF`}{' '}
                            • Min ₹{c.minOrderAmount}
                          </p>
                          <p className="text-[10px] text-[#6B4F43] dark:text-zinc-400">
                            Exp: {new Date(c.validUntil).toLocaleDateString('en-IN')}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!eligible}
                          onClick={() => (isApplied ? removeCoupon() : applyCoupon(c.code))}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-40 shrink-0 ${
                            isApplied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#2D1B14] hover:bg-red-700 text-white'
                          }`}
                        >
                          {isApplied ? 'Applied ✓' : eligible ? 'Apply' : `Min ₹${c.minOrderAmount}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap sm:flex-nowrap gap-2">
              <input
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value);
                  if (couponDiscount > 0) {
                    setCouponDiscount(0);
                    setAppliedCouponInfo(null);
                  }
                }}
                placeholder="Enter promo code (e.g. CHILLI20)"
                className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm uppercase outline-none focus:border-red-600"
              />
              {couponDiscount > 0 ? (
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="px-4 py-3 rounded-xl border border-red-300 text-red-600 text-xs font-extrabold inline-flex items-center gap-1 hover:bg-red-50"
                >
                  <X className="w-3.5 h-3.5" /> Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyCoupon()}
                  className="px-5 py-3 rounded-xl bg-[#2D1B14] text-white text-xs font-extrabold hover:bg-red-700 transition-colors"
                >
                  Apply
                </button>
              )}
            </div>
            {user?.loyaltyPoints > 0 && (
              <label className="flex items-center gap-2.5 text-sm cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={redeemPoints}
                  onChange={(e) => setRedeemPoints(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
                <Award className="w-4 h-4 text-amber-500" />
                <span>
                  Redeem Loyalty Points (Available: {user.loyaltyPoints} pts = ₹
                  {Math.min(user.loyaltyPoints, Math.floor(subtotal * 0.2))} max)
                </span>
              </label>
            )}
          </div>

          {/* 3. Payment Method (Google Pay / QR, Pay Using UPI App, COD) */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
            <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">3. Payment Method</h2>
            {!((settings?.upiPayment?.isEnabled ?? true) && Boolean(settings?.upiPayment?.qrCodeUrl) && Boolean(settings?.upiPayment?.upiId)) && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs font-bold text-amber-900 dark:text-amber-200">
                UPI QR payment is currently unavailable. Please choose Cash on Delivery.
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-3">
              {(settings?.upiPayment?.isEnabled ?? true) && Boolean(settings?.upiPayment?.qrCodeUrl) && Boolean(settings?.upiPayment?.upiId) && (
                <>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('QR')}
                    className={`p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${
                      paymentMethod === 'QR'
                        ? 'border-red-600 bg-red-50 dark:bg-red-950/30 shadow-md ring-2 ring-red-600/20'
                        : 'border-[#EAD8C8] dark:border-zinc-700 hover:border-red-400'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm">Google Pay / QR Payment</p>
                      <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 mt-1">
                        Scan restaurant QR &amp; enter UTR • ₹{grandTotal}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${
                      paymentMethod === 'UPI'
                        ? 'border-red-600 bg-red-50 dark:bg-red-950/30 shadow-md ring-2 ring-red-600/20'
                        : 'border-[#EAD8C8] dark:border-zinc-700 hover:border-red-400'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#2D1B14] text-[#FACC15] flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm">Pay Using UPI App</p>
                      <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 mt-1">
                        GPay, PhonePe, BHIM &amp; others • ₹{grandTotal}
                      </p>
                    </div>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 rounded-2xl border-2 text-left flex items-start gap-3 transition-all ${
                  paymentMethod === 'COD'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 shadow-md ring-2 ring-emerald-600/20'
                    : 'border-[#EAD8C8] dark:border-zinc-700 hover:border-emerald-400'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-extrabold text-sm">Cash on Delivery</p>
                  <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400 mt-1">
                    Pay ₹{grandTotal} on arrival
                  </p>
                </div>
              </button>
            </div>

            {paymentMethod === 'COD' && (
              <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-800 text-xs space-y-1">
                <p className="font-extrabold text-emerald-800 dark:text-emerald-300">Cash on Delivery Instructions</p>
                <p className="text-emerald-700 dark:text-emerald-200">
                  Please keep exact change ready if possible. Payment status remains Pending until collected upon delivery.
                </p>
              </div>
            )}

            {(paymentMethod === 'UPI' || paymentMethod === 'QR') && (settings?.upiPayment?.isEnabled ?? true) && Boolean(settings?.upiPayment?.qrCodeUrl) && Boolean(settings?.upiPayment?.upiId) && (() => {
              const upiParams = new URLSearchParams({
                pa: settings.upiPayment.upiId,
                pn: settings.upiPayment.merchantName || 'Chilli Express',
                tr: clientPaymentRef,
                tn: `Chilli Express Order ${clientPaymentRef}`,
                am: Number(grandTotal).toFixed(2),
                cu: 'INR',
              }).toString();
              const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
              const upiApps = [
                { id: 'Google Pay', label: 'Google Pay', color: 'bg-blue-600 hover:bg-blue-700', link: `tez://upi/pay?${upiParams}` },
                { id: 'PhonePe', label: 'PhonePe', color: 'bg-purple-700 hover:bg-purple-800', link: `phonepe://pay?${upiParams}` },
                { id: 'BHIM UPI', label: 'BHIM', color: 'bg-orange-600 hover:bg-orange-700', link: `bhim://pay?${upiParams}` },
                { id: 'Other UPI', label: 'Other UPI Apps', color: 'bg-[#2D1B14] hover:bg-red-700', link: `upi://pay?${upiParams}` },
              ];

              return (
                <div className="p-5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#FACC15]/70 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAD8C8] dark:border-zinc-800 pb-3">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-extrabold uppercase">
                        Pending Verification Until Admin Approves
                      </span>
                      <h3 className="font-extrabold text-base mt-1">
                        {paymentMethod === 'UPI' ? 'Pay Using UPI App' : 'Google Pay / Official Restaurant QR'}
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-zinc-500 block font-bold">Payable Amount</span>
                      <span className="text-2xl font-extrabold text-red-600">₹{grandTotal}</span>
                    </div>
                  </div>

                  {paymentMethod === 'UPI' && (
                    <div className="space-y-2.5">
                      <p className="text-xs font-bold text-[#4B362E] dark:text-zinc-300">
                        {isMobile
                          ? 'Tap your installed UPI app below to pay. If the app does not open, scan the QR code fallback below.'
                          : 'Desktop detected — UPI app deep-links work on mobile devices. Please scan the QR code below using any UPI app.'}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {upiApps.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => handleLaunchUpiApp(app.id, app.link)}
                            className={`px-3 py-2.5 rounded-xl text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow ${app.color} ${
                              selectedUpiApp === app.id ? 'ring-2 ring-[#FACC15]' : ''
                            }`}
                          >
                            <Smartphone className="w-3.5 h-3.5" /> {app.label}
                          </button>
                        ))}
                      </div>
                      {upiLaunchNote && (
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{upiLaunchNote}</p>
                      )}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4 items-center">
                    <div className="text-center p-4 rounded-2xl bg-white dark:bg-zinc-950 border border-[#EAD8C8] dark:border-zinc-800 space-y-2">
                      <img
                        src={resolveMediaUrl(settings.upiPayment.qrCodeUrl)}
                        alt="Chilli Express Official UPI QR"
                        className="w-44 h-44 mx-auto object-contain rounded-xl border p-1.5 bg-white"
                      />
                      <div className="text-xs font-mono font-bold text-[#2D1B14] dark:text-[#FACC15] flex items-center justify-center gap-1.5">
                        <span>{settings.upiPayment.upiId}</span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(settings.upiPayment.upiId);
                            addToast('Copied', 'UPI ID copied to clipboard.', 'success');
                          }}
                          className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title="Copy UPI ID"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-zinc-500">Ref: {clientPaymentRef}</p>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="font-bold block mb-1">UTR / Payment Reference Number</label>
                        <input
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="Enter 12-digit UTR / Transaction ID"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-[#EAD8C8] dark:border-zinc-700 font-mono text-xs outline-none focus:border-red-600"
                        />
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Upload Payment Proof Screenshot (Optional)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setPaymentScreenshot(f);
                            setScreenshotPreview(f ? URL.createObjectURL(f) : '');
                          }}
                          className="w-full text-[11px]"
                        />
                        {screenshotPreview && (
                          <img src={screenshotPreview} alt="Payment Proof Preview" className="mt-2 h-20 rounded-lg border object-contain" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B4F43] dark:text-zinc-400">
                        Opening a UPI app or uploading a screenshot does not mark the order as Paid. Your order is placed as <strong>Pending Verification</strong> until Admin verifies receipt.
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 4. Security CAPTCHA Verification */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
            <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-red-600" /> 4. Security Verification (CAPTCHA)
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              {captcha.svgDataUrl ? (
                <img
                  src={captcha.svgDataUrl}
                  alt="CAPTCHA Challenge"
                  className="h-14 rounded-xl border-2 border-[#FACC15]/50 shadow-sm select-none"
                />
              ) : (
                <div className="h-14 w-52 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
              )}
              <button
                type="button"
                disabled={loadingCaptcha}
                onClick={loadCaptcha}
                className="px-3.5 py-2.5 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-extrabold inline-flex items-center gap-1.5 hover:border-red-600"
              >
                <RefreshCw className={`w-4 h-4 text-red-600 ${loadingCaptcha ? 'animate-spin' : ''}`} />
                Refresh CAPTCHA
              </button>
              <input
                required
                value={captchaInput}
                onChange={(e) => setCaptchaInput(e.target.value.toUpperCase())}
                placeholder="Enter code shown"
                maxLength={8}
                className="flex-1 min-w-[180px] px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border-2 border-[#EAD8C8] dark:border-zinc-700 text-base font-mono font-extrabold uppercase tracking-widest outline-none focus:border-red-600"
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border-2 border-[#FACC15]/50 h-fit space-y-4 sticky top-24 shadow-lg">
          <h2 className="font-extrabold text-xl text-[#2D1B14] dark:text-white">Bill Summary</h2>
          <div className="max-h-48 overflow-y-auto space-y-2 text-sm border-b border-[#F0E2D6] dark:border-zinc-800 pb-3">
            {cartItems.map((i) => (
              <div key={i.key} className="flex justify-between gap-2">
                <span className="truncate font-medium">
                  {i.quantity}× {i.name}
                </span>
                <span className="font-bold shrink-0">₹{i.price * i.quantity}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>Food Subtotal</span>
              <span className="font-bold">₹{subtotal}</span>
            </div>
            {bulkDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>10% Delivery Discount (₹1500+)</span>
                <span>-₹{bulkDiscount}</span>
              </div>
            )}
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Coupon ({couponCode.toUpperCase()})</span>
                <span>-₹{couponDiscount}</span>
              </div>
            )}
            {pointsDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Loyalty Points</span>
                <span>-₹{pointsDiscount}</span>
              </div>
            )}
            {gst > 0 && (
              <div className="flex justify-between">
                <span>GST ({settings.gstPercent}%)</span>
                <span>₹{gst}</span>
              </div>
            )}
            {orderType === 'Delivery' && deliveryInfo.distanceKm !== null && (
              <div className="flex justify-between text-xs text-[#6B4F43] dark:text-zinc-400">
                <span>Delivery Distance</span>
                <span className="font-bold">{deliveryInfo.distanceKm} KM</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery Charge</span>
              <span className="font-bold">
                {orderType !== 'Delivery' ? '₹0 (Pickup / Dine-In)' : `₹${delivery}`}
              </span>
            </div>

            <div className="pt-3 border-t border-[#F0E2D6] dark:border-zinc-800 flex justify-between text-xl font-extrabold text-[#2D1B14] dark:text-white">
              <span>Final Payable Amount</span>
              <span className="text-red-600">₹{grandTotal}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || deliveryBlocked}
            className="w-full py-4 rounded-xl btn-chilli font-extrabold text-base flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="w-5 h-5" />
            {loading
              ? 'Confirming Order...'
              : deliveryBlocked
              ? !deliveryInfo.isDeliverable
                ? 'Delivery Unavailable (Max 15 KM)'
                : 'Minimum Order Not Met'
              : `FINAL CONFIRM ORDER • ₹${grandTotal}`}
          </button>
        </div>
      </form>
    </div>
  );
}
