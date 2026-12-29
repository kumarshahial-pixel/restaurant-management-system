import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, FileDown, ShoppingBag, CreditCard, MapPin, Clock, Phone, MessageCircle } from 'lucide-react';
import api from '../api/axios';
import { formatISTDateTime } from '../utils/dateTime';

export default function OrderConfirmation() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/orders/${id}`)
      .then(({ data }) => {
        setOrder(data.order);
        setPayment(data.payment);
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load order confirmation.'))
      .finally(() => setLoading(false));
  }, [id]);

  const downloadInvoice = async () => {
    try {
      const res = await api.get(`/orders/${order._id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ChilliExpress-${order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download invoice right now.');
    }
  };

  if (loading) {
    return <div className="py-20 text-center text-[#6B4F43]">Loading order confirmation...</div>;
  }
  if (error || !order) {
    return <div className="py-20 text-center text-red-600 font-bold">{error || 'Order not found'}</div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="rounded-3xl bg-white dark:bg-[#231510] border-2 border-[#FACC15]/50 shadow-xl p-8 sm:p-10 space-y-6">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase tracking-wider">
            Order {order.status}
          </span>
          <h1 className="text-3xl font-extrabold text-[#2D1B14] dark:text-white">
            Thank You, {order.customerName}!
          </h1>
          <p className="text-sm text-[#6B4F43] dark:text-zinc-300">
            Your Chilli Express order <strong>{order.orderNumber}</strong> has been placed on{' '}
            <strong>{formatISTDateTime(order.createdAt)} IST</strong>.
          </p>
          {['QR', 'UPI'].includes(order.paymentMethod) && order.paymentStatus === 'Pending Verification' && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-amber-900 dark:text-amber-200 text-xs font-bold">
              Your {order.paymentMethod} payment (Amount: <strong>₹{order.totalAmount}</strong>
              {order.upiPaymentRef ? ` • Ref: ${order.upiPaymentRef}` : ''}) is currently{' '}
              <strong>Pending Verification</strong>. Payment confirmation will appear once our Admin verifies the actual transaction.
            </div>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-4 p-5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-sm">
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase text-[#785C50]">Order Details</div>
            <div><strong>Order ID:</strong> {order.orderNumber}</div>
            <div><strong>Order Type:</strong> {order.orderType}</div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-red-600" />
              <span>Est. Prep: {order.estimatedPrepMinutes || 25} mins</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase text-[#785C50]">Payment Details</div>
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-red-600" />
              <span><strong>Method:</strong> {order.paymentMethod}</span>
            </div>
            <div>
              <strong>Payment Status:</strong>{' '}
              <span className={order.paymentStatus === 'Paid' ? 'text-emerald-600 font-extrabold' : 'text-amber-600 font-extrabold'}>
                {order.paymentStatus}
              </span>
            </div>
            {(order.razorpayPaymentId || payment?.razorpayPaymentId) && (
              <div className="text-xs break-all">
                <strong>Payment ID:</strong> {order.razorpayPaymentId || payment?.razorpayPaymentId}
              </div>
            )}
          </div>
        </div>

        {order.orderType === 'Delivery' && order.deliveryAddress?.street && (
          <div className="p-4 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-sm flex items-start gap-2.5">
            <MapPin className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Delivery Address ({order.deliveryDistanceKm} KM)</div>
              <div className="text-[#6B4F43] dark:text-zinc-300">
                {order.deliveryAddress.street}, {order.deliveryAddress.city} - {order.deliveryAddress.pincode}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2.5 border-t border-b border-[#EAD8C8] dark:border-zinc-800 py-4 text-sm">
          <h2 className="font-extrabold text-base">Items Ordered</h2>
          {order.items.map((item, idx) => (
            <div key={idx} className="flex justify-between">
              <span>{item.quantity}× {item.name}</span>
              <span className="font-bold">₹{item.price * item.quantity}</span>
            </div>
          ))}
          <div className="pt-2 border-t border-dashed border-[#EAD8C8] dark:border-zinc-800 space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span>₹{order.subtotal}</span></div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Discount</span><span>-₹{order.discountAmount}</span>
              </div>
            )}
            <div className="flex justify-between"><span>Delivery Charge</span><span>₹{order.deliveryCharge}</span></div>
            <div className="flex justify-between text-lg font-extrabold pt-1">
              <span>Total Paid / Payable</span>
              <span className="text-red-600">₹{order.totalAmount}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <Link to="/my-orders" className="px-6 py-3 rounded-xl btn-chilli font-extrabold text-sm inline-flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" /> Track My Orders
          </Link>
          <button
            type="button"
            onClick={downloadInvoice}
            className="px-6 py-3 rounded-xl bg-[#2D1B14] text-white font-extrabold text-sm inline-flex items-center gap-2 hover:bg-red-700 transition-colors"
          >
            <FileDown className="w-4 h-4" /> Download Invoice
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs text-center space-y-1.5">
          <p className="font-bold text-[#2D1B14] dark:text-white">
            Manager: Anish Kumar &bull; New Bypass Road, NH-30A, Daniyawan (Patna)
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="tel:+919128666600" className="text-red-600 font-extrabold inline-flex items-center gap-1 hover:underline">
              <Phone className="w-3.5 h-3.5" /> +91 91286 66600
            </a>
            <a href="https://wa.me/919128666600" target="_blank" rel="noreferrer" className="text-emerald-600 font-extrabold inline-flex items-center gap-1 hover:underline">
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support
            </a>
            <a href="mailto:chilliexpress.patna@gmail.com" className="text-[#6B4F43] dark:text-zinc-300 font-bold hover:underline">
              chilliexpress.patna@gmail.com
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
