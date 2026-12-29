import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileDown,
  Printer,
  RotateCcw,
  Eye,
  XCircle,
  ShoppingBag,
  Clock,
  MapPin,
  CreditCard,
  CheckCircle2,
  X,
  Truck,
  ChefHat,
  Package,
  Upload,
} from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useSocket } from '../context/SocketContext';
import { formatISTDateTime } from '../utils/dateTime';

const TIMELINE_STEPS = [
  { key: 'Order Placed', label: 'Order Placed', icon: ShoppingBag },
  { key: 'Confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'Preparing', label: 'Preparing', icon: ChefHat },
  { key: 'Ready for Pickup', label: 'Ready for Pickup', icon: Package },
  { key: 'Out for Delivery', label: 'Out for Delivery', icon: Truck },
  { key: 'Delivered', label: 'Delivered', icon: CheckCircle2 },
];

const normalizeStatus = (status) => {
  if (status === 'Pending' || status === 'Placed') return 'Order Placed';
  if (status === 'Ready' || status === 'Served') return 'Ready for Pickup';
  if (status === 'Completed') return 'Delivered';
  return status;
};

const statusBadgeClass = (status) => {
  switch (normalizeStatus(status)) {
    case 'Order Placed':
      return 'bg-[#FACC15]/25 text-[#713F12] dark:text-[#FACC15] border-[#FACC15]';
    case 'Confirmed':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-300';
    case 'Preparing':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-300';
    case 'Ready for Pickup':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-300';
    case 'Out for Delivery':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300';
    case 'Delivered':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300';
    case 'Cancelled':
      return 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border-red-300';
    default:
      return 'bg-zinc-100 text-zinc-800 border-zinc-300';
  }
};

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [resubmitOrder, setResubmitOrder] = useState(null);
  const [newScreenshot, setNewScreenshot] = useState(null);
  const [resubmitting, setResubmitting] = useState(false);

  const { addToCart, clearCart } = useCart();
  const { socket, addToast } = useSocket();
  const navigate = useNavigate();

  const loadOrders = async () => {
    try {
      const { data } = await api.get('/orders/my');
      setOrders(data);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handler = (updatedOrder) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === updatedOrder._id);
        if (exists) return prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o));
        return [updatedOrder, ...prev];
      });
      setSelectedOrder((prev) => (prev?._id === updatedOrder._id ? updatedOrder : prev));
    };
    socket.on('order:updated', handler);
    return () => socket.off('order:updated', handler);
  }, [socket]);

  const downloadInvoice = async (orderId, orderNumber) => {
    try {
      const res = await api.get(`/orders/${orderId}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ChilliExpress-${orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      addToast('Error', 'Unable to download receipt.', 'error');
    }
  };

  const handleReorder = (order) => {
    clearCart();
    let addedCount = 0;
    order.items.forEach((it) => {
      if (it.food) {
        addToCart(
          {
            _id: it.food,
            name: it.name.replace(/\s*\((Half|Full)\)$/, ''),
            image: it.image,
            price: it.price,
            halfPrice: it.portion === 'Half' ? it.price : null,
            fullPrice: it.portion === 'Full' ? it.price : null,
          },
          it.quantity,
          it.customizations || [],
          it.specialInstructions || '',
          it.portion || 'Regular'
        );
        addedCount += it.quantity;
      }
    });
    if (addedCount > 0) {
      addToast('Items Added to Cart', `${addedCount} item(s) from ${order.orderNumber} added.`, 'success');
      navigate('/cart');
    } else {
      addToast('Unavailable', 'Could not reorder items from this order.', 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    const reason = window.prompt('Optional: Enter a reason for cancelling this order:');
    if (reason === null) return;
    setCancellingId(orderId);
    try {
      const { data } = await api.patch(`/orders/${orderId}/cancel`, {
        reason: reason.trim() || 'Cancelled by customer',
      });
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data : o)));
      addToast('Order Cancelled', `Order ${data.orderNumber} has been cancelled.`, 'info');
    } catch (err) {
      addToast('Cannot Cancel', err.response?.data?.message || 'Cancellation failed.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handleResubmitQr = async (e) => {
    e.preventDefault();
    if (!resubmitOrder || !newScreenshot) return;
    setResubmitting(true);
    try {
      const formData = new FormData();
      formData.append('paymentScreenshot', newScreenshot);
      const endpoint =
        resubmitOrder.paymentStatus === 'Rejected'
          ? `/orders/${resubmitOrder._id}/resubmit-qr`
          : `/orders/${resubmitOrder._id}/upload-payment-proof`;
      const { data } = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setOrders((prev) => prev.map((o) => (o._id === resubmitOrder._id ? data.order : o)));
      addToast('Resubmitted', 'Payment screenshot resubmitted for Admin verification.', 'success');
      setResubmitOrder(null);
      setNewScreenshot(null);
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not resubmit payment screenshot.', 'error');
    } finally {
      setResubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-widest text-red-600">
            Live Order History &amp; Tracking
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#2D1B14] dark:text-white mt-1">
            My Orders
          </h1>
        </div>
        <Link
          to="/menu"
          className="px-5 py-2.5 rounded-xl btn-chilli text-sm font-extrabold inline-flex items-center gap-2"
        >
          <ShoppingBag className="w-4 h-4" /> Order More Food
        </Link>
      </div>

      {loading ? (
        <div className="py-16 text-center text-[#6B4F43] dark:text-zinc-400 font-semibold">
          Loading your orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="p-12 sm:p-16 text-center rounded-3xl bg-white dark:bg-[#231510] border-2 border-dashed border-[#EAD8C8] dark:border-zinc-800 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-red-600">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">No Orders Yet</h2>
          <p className="text-sm text-[#6B4F43] dark:text-zinc-400 max-w-md mx-auto">
            Hungry? Explore Chilli Express&apos;s fresh Soups, Chowmein, Rolls, Kababs, Biryani &amp; Curries and place your first order!
          </p>
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl btn-chilli font-extrabold text-sm"
          >
            Browse Chilli Express Menu
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((o) => {
            const norm = normalizeStatus(o.status);
            const activeIdx = TIMELINE_STEPS.findIndex((s) => s.key === norm);
            const canCancel = ['Order Placed', 'Confirmed'].includes(norm);

            return (
              <div
                key={o._id}
                className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 shadow-sm space-y-5"
              >
                {/* Top Row */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0E2D6] dark:border-zinc-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-extrabold text-xl text-red-600">{o.orderNumber}</span>
                      <span className={`px-3 py-0.5 rounded-full text-xs font-extrabold border ${statusBadgeClass(o.status)}`}>
                        {norm}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700">
                        {o.orderType}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                      Placed on {formatISTDateTime(o.createdAt)} IST
                      {o.estimatedPrepMinutes && norm !== 'Delivered' && norm !== 'Cancelled' && (
                        <span className="ml-2 inline-flex items-center gap-1 text-emerald-600 font-bold">
                          • <Clock className="w-3 h-3" /> Est. {o.orderType === 'Delivery' ? `${o.estimatedPrepMinutes + 15} mins` : `${o.estimatedPrepMinutes} mins`}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">₹{o.totalAmount}</div>
                    <div className="text-xs font-semibold flex items-center justify-end gap-1.5 mt-0.5">
                      <CreditCard className="w-3.5 h-3.5 text-red-600" />
                      <span>{o.paymentMethod}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-extrabold ${
                          o.paymentStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : o.paymentStatus === 'Failed'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.paymentStatus}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Items List with Images & Half/Full */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {o.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-center gap-3"
                    >
                      <img
                        src={it.image || 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=200&q=80'}
                        alt={it.name}
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm text-[#2D1B14] dark:text-white truncate">{it.name}</p>
                        <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                          {it.quantity} × ₹{it.price}
                          {it.portion && it.portion !== 'Regular' ? ` • ${it.portion}` : ''}
                        </p>
                      </div>
                      <span className="font-extrabold text-sm text-red-600 shrink-0">
                        ₹{it.price * it.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Address + Price Summary */}
                <div className="grid md:grid-cols-2 gap-4 text-xs bg-[#FFF8F0]/70 dark:bg-zinc-900/60 p-4 rounded-2xl border border-[#EAD8C8] dark:border-zinc-800">
                  <div className="space-y-1">
                    <div className="font-extrabold uppercase text-[#785C50] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-600" />
                      {o.orderType === 'Delivery' ? 'Delivery Address' : 'Order Mode'}
                    </div>
                    {o.orderType === 'Delivery' && o.deliveryAddress?.street ? (
                      <p className="text-sm font-medium text-[#2D1B14] dark:text-zinc-200">
                        {o.deliveryAddress.street}, {o.deliveryAddress.city} - {o.deliveryAddress.pincode}
                        {o.deliveryDistanceKm ? ` (${o.deliveryDistanceKm} KM)` : ''}
                      </p>
                    ) : (
                      <p className="text-sm font-medium text-[#2D1B14] dark:text-zinc-200">
                        {o.orderType} {o.tableNumber ? `• Table ${o.tableNumber}` : '• Store Pickup at Chilli Express'}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 md:text-right">
                    <div>Subtotal: <strong>₹{o.subtotal}</strong></div>
                    {o.discountAmount > 0 && (
                      <div className="text-emerald-600 font-bold">Discount: -₹{o.discountAmount}</div>
                    )}
                    <div>Delivery Charges: <strong>₹{o.deliveryCharge}</strong></div>
                    <div className="text-sm font-extrabold text-red-600">Final Amount: ₹{o.totalAmount}</div>
                  </div>
                </div>

                {/* Order Tracking Timeline */}
                {norm === 'Cancelled' ? (
                  <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 font-semibold">
                    Order Cancelled{o.cancellationReason ? `: ${o.cancellationReason}` : '.'}
                  </div>
                ) : (
                  <div className="pt-2">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {TIMELINE_STEPS.map((st, idx) => {
                        const Icon = st.icon;
                        const done = idx <= activeIdx;
                        return (
                          <div key={st.key} className="text-center space-y-1.5">
                            <div className="flex items-center justify-center">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                                  done
                                    ? 'bg-red-600 border-red-600 text-white shadow'
                                    : 'bg-white dark:bg-zinc-900 border-[#EAD8C8] dark:border-zinc-700 text-zinc-400'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                            </div>
                            <div
                              className={`h-1.5 rounded-full ${
                                done ? 'bg-gradient-to-r from-red-600 to-[#FACC15]' : 'bg-zinc-200 dark:bg-zinc-800'
                              }`}
                            />
                            <p className={`text-[11px] font-bold ${done ? 'text-red-600 dark:text-[#FACC15]' : 'text-zinc-400'}`}>
                              {st.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Pending Verification' && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-900 dark:text-amber-200 font-bold">
                    <span>
                      {o.paymentMethod} Payment (₹{o.totalAmount}) is <strong>Pending Verification</strong>. It will update to Paid once verified by Admin.
                    </span>
                    {!o.paymentScreenshot && (
                      <button
                        type="button"
                        onClick={() => {
                          setResubmitOrder(o);
                          setNewScreenshot(null);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#B91C1C] text-white text-xs font-extrabold inline-flex items-center gap-1"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload Payment Screenshot
                      </button>
                    )}
                  </div>
                )}

                {['QR', 'UPI'].includes(o.paymentMethod) && o.paymentStatus === 'Rejected' && (
                  <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 text-xs space-y-2">
                    <div className="font-extrabold text-red-700 dark:text-red-300">
                      UPI QR Payment Rejected{o.paymentVerification?.rejectionReason ? `: ${o.paymentVerification.rejectionReason}` : '.'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResubmitOrder(o);
                        setNewScreenshot(null);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Upload Corrected Screenshot
                    </button>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0E2D6] dark:border-zinc-800">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setSelectedOrder(o)}
                      className="px-3.5 py-2 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold hover:border-red-600 inline-flex items-center gap-1.5"
                    >
                      <Eye className="w-3.5 h-3.5 text-red-600" /> View Order Details
                    </button>
                    <button
                      onClick={() => handleReorder(o)}
                      className="px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold hover:brightness-95 inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reorder
                    </button>
                    <button
                      onClick={() => downloadInvoice(o._id, o.orderNumber)}
                      className="px-3.5 py-2 rounded-xl bg-[#2D1B14] text-white text-xs font-bold hover:bg-red-700 inline-flex items-center gap-1.5"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Download Receipt
                    </button>
                  </div>

                  {canCancel && (
                    <button
                      disabled={cancellingId === o._id}
                      onClick={() => handleCancelOrder(o._id)}
                      className="px-3.5 py-2 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      {cancellingId === o._id ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#231510] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 border-2 border-[#FACC15]/40 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAD8C8] dark:border-zinc-800 pb-4">
              <div>
                <h2 className="text-2xl font-extrabold text-red-600">{selectedOrder.orderNumber}</h2>
                <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:text-red-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <h3 className="font-extrabold">Items Ordered</h3>
              {selectedOrder.items.map((it, i) => (
                <div key={i} className="flex justify-between py-1.5 border-b border-dashed border-[#EAD8C8] dark:border-zinc-800">
                  <span>
                    {it.quantity}× {it.name} {it.portion && it.portion !== 'Regular' ? `(${it.portion})` : ''}
                  </span>
                  <span className="font-bold">₹{it.price * it.quantity}</span>
                </div>
              ))}
              <div className="pt-2 space-y-1 text-sm">
                <div className="flex justify-between"><span>Subtotal</span><span>₹{selectedOrder.subtotal}</span></div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Discount</span><span>-₹{selectedOrder.discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between"><span>Delivery Charge</span><span>₹{selectedOrder.deliveryCharge}</span></div>
                <div className="flex justify-between text-lg font-extrabold text-red-600 pt-1">
                  <span>Total Amount</span><span>₹{selectedOrder.totalAmount}</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 text-xs space-y-1">
              <div><strong>Payment Method:</strong> {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})</div>
              {selectedOrder.razorpayOrderId && <div><strong>Razorpay Order ID:</strong> {selectedOrder.razorpayOrderId}</div>}
              {selectedOrder.razorpayPaymentId && <div><strong>Razorpay Payment ID:</strong> {selectedOrder.razorpayPaymentId}</div>}
              {selectedOrder.specialInstructions && <div><strong>Instructions:</strong> {selectedOrder.specialInstructions}</div>}
            </div>

            {selectedOrder.statusHistory?.length > 0 && (
              <div className="space-y-2">
                <h3 className="font-extrabold text-sm">Status History</h3>
                <div className="space-y-1.5">
                  {selectedOrder.statusHistory.map((h, i) => (
                    <div key={i} className="flex justify-between text-xs p-2 rounded-xl bg-zinc-50 dark:bg-zinc-900">
                      <span className="font-bold">{h.status} {h.note ? `— ${h.note}` : ''}</span>
                      <span className="text-zinc-500">{new Date(h.updatedAt).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 justify-end pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-xl border border-[#EAD8C8] dark:border-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button
                onClick={() => downloadInvoice(selectedOrder._id, selectedOrder.orderNumber)}
                className="px-4 py-2.5 rounded-xl btn-chilli text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FileDown className="w-4 h-4" /> Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Resubmit QR Payment Modal */}
      {resubmitOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleResubmitQr}
            className="bg-white dark:bg-[#231510] rounded-3xl max-w-md w-full p-6 space-y-4 border-2 border-[#FACC15]/50 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-red-600">Resubmit UPI Payment • {resubmitOrder.orderNumber}</h3>
              <button type="button" onClick={() => setResubmitOrder(null)} className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#6B4F43] dark:text-zinc-300">
              Upload a clear payment screenshot for ₹{resubmitOrder.totalAmount} so our Admin can verify your payment.
            </p>
            <div>
              <label className="text-xs font-bold block mb-1">Payment Screenshot *</label>
              <input
                required
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={(e) => setNewScreenshot(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResubmitOrder(null)} className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={resubmitting} className="px-4 py-2 rounded-xl btn-chilli text-xs font-extrabold disabled:opacity-50">
                {resubmitting ? 'Submitting...' : 'Submit for Verification'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
