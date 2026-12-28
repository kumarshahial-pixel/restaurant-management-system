import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Checkout() {
  const { cartItems, subtotal, clearCart, tableNumber } = useCart();
  const { user, fetchMe } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();

  const [orderType, setOrderType] = useState(tableNumber ? 'Table-QR' : 'Delivery');
  const [tbl, setTbl] = useState(tableNumber || '');
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState({
    street: user?.address?.street || '',
    city: user?.address?.city || 'Patna',
    state: user?.address?.state || 'Bihar',
    pincode: user?.address?.pincode || '801304',
  });

  const [deliveryInfo, setDeliveryInfo] = useState({
    distanceKm: 1.2,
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

  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [redeemPoints, setRedeemPoints] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Razorpay');
  const [instructions, setInstructions] = useState('');
  const [settings, setSettings] = useState({ gstPercent: 0, deliveryCharge: 40 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    api.get('/admin/settings').then(({ data }) => {
      if (data) setSettings(data);
    }).catch(() => {});
  }, [user, navigate]);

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
    }, 300);
    return () => clearTimeout(timer);
  }, [orderType, address.pincode, address.street, subtotal, user]);

  const pointsDiscount = redeemPoints ? Math.min(user?.loyaltyPoints || 0, Math.floor(subtotal * 0.2)) : 0;
  const bulkDiscount = orderType === 'Delivery' ? deliveryInfo.bulkDiscount || 0 : 0;
  const totalDiscount = bulkDiscount + couponDiscount + pointsDiscount;
  const taxableAmount = Math.max(0, subtotal - totalDiscount);
  const gst = Math.round((taxableAmount * (settings.gstPercent || 0)) / 100);
  const delivery = orderType === 'Delivery' ? Number(deliveryInfo.deliveryCharge ?? 40) : 0;
  const grandTotal = Math.max(1, Math.round(taxableAmount + gst + delivery));

  const applyCoupon = async () => {
    setError('');
    try {
      const { data } = await api.post('/coupons/validate', { code: couponCode, subtotal });
      setCouponDiscount(data.discount);
      addToast('Coupon Applied!', `Saved ₹${data.discount} with ${data.coupon.code}`, 'success');
    } catch (err) {
      setCouponDiscount(0);
      setError(err.response?.data?.message || 'Invalid coupon');
    }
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

    setLoading(true);
    try {
      const { data } = await api.post('/orders', {
        items: cartItems,
        orderType,
        tableNumber: tbl,
        deliveryAddress: address,
        couponCode: couponDiscount > 0 ? couponCode : '',
        loyaltyPointsToRedeem: pointsDiscount,
        paymentMethod,
        specialInstructions: instructions,
        customerName,
        customerPhone: cleanPhone,
      });

      if (paymentMethod === 'COD') {
        clearCart();
        await fetchMe();
        addToast('Order Confirmed!', `Order ${data.order.orderNumber} placed via COD.`, 'success');
        navigate(`/order-confirmation/${data.order._id}`);
        return;
      }

      if (!window.Razorpay) {
        setError('Razorpay SDK failed to load. Please refresh or choose Cash on Delivery.');
        setLoading(false);
        return;
      }

      const options = {
        key: data.razorpayKeyId,
        amount: data.razorpayOrder.amount,
        currency: 'INR',
        name: 'Chilli Express',
        description: `Order ${data.orderNumber}`,
        order_id: data.razorpayOrder.id,
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/orders/verify-payment', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            clearCart();
            await fetchMe();
            addToast('Payment Verified!', `Order ${verifyRes.data.order.orderNumber} confirmed!`, 'success');
            navigate(`/order-confirmation/${verifyRes.data.order._id}`);
          } catch (verErr) {
            setError(verErr.response?.data?.message || 'Payment verification failed');
          }
        },
        modal: {
          ondismiss: async () => {
            await api.post('/orders/payment-failed', {
              razorpay_order_id: data.razorpayOrder.id,
              reason: 'User closed Razorpay checkout',
            });
            setError('Payment was cancelled. You can retry or switch to Cash on Delivery.');
          },
        },
        prefill: {
          name: customerName,
          email: user?.email,
          contact: cleanPhone,
        },
        theme: { color: '#B91C1C' },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        await api.post('/orders/payment-failed', {
          razorpay_order_id: data.razorpayOrder.id,
          reason: resp.error?.description,
        });
        setError(resp.error?.description || 'Payment failed. Please retry.');
      });
      rzp.open();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not place order');
    } finally {
      setLoading(false);
    }
  };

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
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">
                      Full Delivery Address / Landmark
                    </label>
                    <input
                      required
                      value={address.street}
                      onChange={(e) => setAddress({ ...address, street: e.target.value })}
                      placeholder="House/Street, Landmark near NH-30A, Daniyawan..."
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">City</label>
                    <input
                      required
                      value={address.city}
                      onChange={(e) => setAddress({ ...address, city: e.target.value })}
                      placeholder="City (e.g. Patna)"
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-400 mb-1 block">PIN Code</label>
                    <input
                      required
                      maxLength={6}
                      value={address.pincode}
                      onChange={(e) => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, '') })}
                      placeholder="6-digit PIN (e.g. 801304)"
                      className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                {/* Distance & Minimum Order Status Box */}
                <div
                  className={`p-4 rounded-xl border-2 text-sm space-y-1.5 ${
                    deliveryBlocked
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
                      : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-extrabold">
                    <span className="flex items-center gap-1.5">
                      {deliveryBlocked ? <AlertTriangle className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                      {checkingDelivery
                        ? 'Calculating delivery distance...'
                        : `Distance: ~${deliveryInfo.distanceKm} KM (${deliveryInfo.slabLabel})`}
                    </span>
                    {deliveryInfo.isDeliverable && (
                      <span>Min Order: ₹{deliveryInfo.minOrderRequired}</span>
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

            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Enter promo code (e.g. CHILLI20)"
                className="flex-1 px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm uppercase outline-none focus:border-red-600"
              />
              <button
                type="button"
                onClick={applyCoupon}
                className="px-5 py-3 rounded-xl bg-[#2D1B14] text-white text-xs font-extrabold hover:bg-red-700 transition-colors"
              >
                Apply
              </button>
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

          {/* 3. Payment Method */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-4 shadow-sm">
            <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">3. Payment Method</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('Razorpay')}
                className={`p-4 rounded-xl border-2 text-left flex items-center gap-3 transition-all ${
                  paymentMethod === 'Razorpay'
                    ? 'border-red-600 bg-red-50 dark:bg-red-950/30'
                    : 'border-[#EAD8C8] dark:border-zinc-700'
                }`}
              >
                <CreditCard className="w-6 h-6 text-red-600 shrink-0" />
                <div>
                  <p className="font-extrabold text-sm">Razorpay Online</p>
                  <p className="text-xs text-[#6B4F43] dark:text-zinc-400">UPI, Cards, NetBanking &amp; Wallets</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 rounded-xl border-2 text-left flex items-center gap-3 transition-all ${
                  paymentMethod === 'COD'
                    ? 'border-red-600 bg-red-50 dark:bg-red-950/30'
                    : 'border-[#EAD8C8] dark:border-zinc-700'
                }`}
              >
                <Banknote className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-extrabold text-sm">Cash on Delivery / Pickup</p>
                  <p className="text-xs text-[#6B4F43] dark:text-zinc-400">Pay via cash or UPI on arrival</p>
                </div>
              </button>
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
              <span>Item Total</span>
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
            <div className="flex justify-between">
              <span>Delivery Charges</span>
              <span className="font-bold">{delivery === 0 ? '₹0 (Pickup/Dine-In)' : `₹${delivery}`}</span>
            </div>
            <div className="pt-3 border-t border-[#F0E2D6] dark:border-zinc-800 flex justify-between text-xl font-extrabold text-[#2D1B14] dark:text-white">
              <span>Grand Total</span>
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
              ? 'Processing...'
              : deliveryBlocked
              ? 'Minimum Order Not Met'
              : paymentMethod === 'Razorpay'
              ? `Pay ₹${grandTotal} with Razorpay`
              : `Confirm Order • ₹${grandTotal}`}
          </button>
        </div>
      </form>
    </div>
  );
}
