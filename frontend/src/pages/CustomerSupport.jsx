import { useEffect, useRef, useState } from 'react';
import {
  Phone,
  MessageCircle,
  Send,
  ChevronDown,
  ChevronUp,
  Headphones,
  UserCheck,
  CheckCircle2,
  MapPin,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const SUPPORT_PHONE = '+91 91286 66600';
const SUPPORT_TEL = '+919128666600';
const WHATSAPP_URL = 'https://wa.me/919128666600';
const MANAGER_NAME = 'Anish Kumar';
const SUPPORT_EMAIL = 'chilliexpress.patna@gmail.com';

const ISSUE_CATEGORIES = [
  'Order Not Received',
  'Payment Problem',
  'Order Cancellation',
  'Refund Request',
  'Delivery Problem',
  'Food Quality Issue',
  'Other',
];

const FAQS = [
  {
    q: 'How can I track my current Chilli Express order?',
    a: 'Go to My Orders from the navigation bar or your profile. You will see live status updates (Order Placed, Confirmed, Preparing, Ready for Pickup, Out for Delivery, Delivered) automatically without refreshing.',
  },
  {
    q: 'My Razorpay payment was deducted, what should I do?',
    a: 'Orders are automatically created and confirmed right after Razorpay signature verification. If your payment failed or did not redirect, check My Orders first or submit a Support Ticket under "Payment Problem" with your Razorpay Payment ID.',
  },
  {
    q: 'What are the delivery areas, timings, and minimum order rules?',
    a: 'We deliver around New Bypass Road, NH-30A, Daniyawan (Patna) from 11 AM to 9 PM. Minimum order depends on distance (₹199 for 00–02 KM up to ₹599 for 07–08 KM). Home delivery orders of ₹1500+ get a flat 10% discount.',
  },
  {
    q: 'When can I cancel an order or request a refund?',
    a: 'You can cancel an order directly from My Orders while it is in "Order Placed" or "Confirmed" status. Once food preparation begins, please call Customer Support at +91 91286 66600 for assistance.',
  },
];

export default function CustomerSupport() {
  const { user } = useAuth();
  const { addToast } = useSocket();
  const formRef = useRef(null);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [orderId, setOrderId] = useState('');
  const [issueCategory, setIssueCategory] = useState(ISSUE_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [myTickets, setMyTickets] = useState([]);
  const [openFaq, setOpenFaq] = useState(0);

  const loadTickets = () => {
    api.get('/support/my').then(({ data }) => setMyTickets(data)).catch(() => {});
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmittedSuccess(false);
    try {
      await api.post('/support', {
        customerName,
        email,
        phone: user?.phone || '',
        orderId,
        issueCategory,
        message,
      });
      setSubmittedSuccess(true);
      setOrderId('');
      setMessage('');
      addToast('Support Ticket Submitted', 'We have received your request and will respond soon.', 'success');
      loadTickets();
    } catch (err) {
      addToast('Error', err.response?.data?.message || 'Could not submit support ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#B91C1C] text-white p-8 sm:p-10 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold uppercase">
            <Headphones className="w-3.5 h-3.5" /> Chilli Express Customer Support
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold">We&apos;re Here to Help You</h1>
          <p className="text-amber-100 text-sm sm:text-base">
            Need help with an order, Razorpay payment, delivery, or refund? Reach out to our support team directly.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href={`tel:${SUPPORT_TEL}`}
            className="px-5 py-3 rounded-xl bg-[#FACC15] text-[#2D1B14] font-extrabold text-sm inline-flex items-center gap-2 hover:brightness-95 shadow-lg"
          >
            <Phone className="w-4 h-4" /> Call Customer Support
          </a>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-lg"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp Support
          </a>
          <button
            type="button"
            onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-sm"
          >
            Contact Support
          </button>
        </div>
      </div>

      {/* Contact & Manager Reference Cards */}
      <div className="grid sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 shadow-xs">
          <Phone className="w-7 h-7 text-red-600" />
          <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">Customer Support</h2>
          <a href={`tel:${SUPPORT_TEL}`} className="text-2xl font-extrabold text-red-600 hover:underline block">
            {SUPPORT_PHONE}
          </a>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
            Email: <a href={`mailto:${SUPPORT_EMAIL}`} className="text-red-600 font-bold hover:underline">{SUPPORT_EMAIL}</a>
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 shadow-xs">
          <UserCheck className="w-7 h-7 text-[#EAB308]" />
          <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">Manager Reference</h2>
          <p className="text-xl font-extrabold text-[#2D1B14] dark:text-[#FACC15]">{MANAGER_NAME}</p>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
            Restaurant Manager • Chilli Express, Daniyawan (Patna)
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2 shadow-xs">
          <MapPin className="w-7 h-7 text-emerald-600" />
          <h2 className="font-extrabold text-lg text-[#2D1B14] dark:text-white">Location &amp; Hours</h2>
          <p className="text-sm font-bold text-[#2D1B14] dark:text-white">
            New Bypass Road, NH-30A, Daniyawan (Patna)
          </p>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-red-600" /> Delivery Hours: 11 AM to 9 PM
          </p>
        </div>
      </div>

      {/* FAQ + Support Form */}
      <div className="grid lg:grid-cols-2 gap-8 items-start">
        {/* FAQs */}
        <div className="space-y-4">
          <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full p-4 text-left flex items-center justify-between gap-3 font-bold text-sm sm:text-base text-[#2D1B14] dark:text-white"
                >
                  <span>{item.q}</span>
                  {openFaq === idx ? <ChevronUp className="w-4 h-4 text-red-600 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
                </button>
                {openFaq === idx && (
                  <div className="px-4 pb-4 text-sm text-[#6B4F43] dark:text-zinc-300 border-t border-[#F0E2D6] dark:border-zinc-800 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="p-5 rounded-2xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 flex items-start gap-3 text-xs text-[#6B4F43] dark:text-zinc-300">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-sm text-[#2D1B14] dark:text-white block">Refund &amp; Cancellation Policy</strong>
              Cancelled prepaid Razorpay orders are eligible for refund back to the original payment method within 5–7 business days.
            </div>
          </div>
        </div>

        {/* Support Ticket Form */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#231510] border-2 border-[#FACC15]/40 shadow-lg space-y-4"
        >
          <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">Submit a Support Request</h2>
          <p className="text-xs text-[#6B4F43] dark:text-zinc-400">
            Your ticket is saved directly in our system and reviewed by the Chilli Express support team.
          </p>

          {submittedSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 text-emerald-700 dark:text-emerald-300 text-sm font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              Your support request has been submitted successfully!
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-300 block mb-1">Customer Name *</label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-300 block mb-1">Registered Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-300 block mb-1">Order ID (Optional)</label>
                <input
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="e.g. CE-ORD-123456"
                  className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-300 block mb-1">Issue Category *</label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
                >
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-[#6B4F43] dark:text-zinc-300 block mb-1">Message *</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue in detail..."
                className="w-full p-4 rounded-xl bg-[#FFF8F0] dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-700 text-sm outline-none focus:border-red-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl btn-chilli font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
          </button>
        </form>
      </div>

      {/* My Submitted Tickets */}
      {myTickets.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-extrabold text-[#2D1B14] dark:text-white">My Recent Support Tickets</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {myTickets.map((t) => (
              <div
                key={t._id}
                className="p-5 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-red-600">{t.issueCategory}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FACC15]/25 text-[#2D1B14] dark:text-[#FACC15]">
                    {t.ticketStatus}
                  </span>
                </div>
                {t.orderId && <p className="text-xs font-semibold text-[#785C50]">Order ID: {t.orderId}</p>}
                <p className="text-sm text-[#2D1B14] dark:text-zinc-200">{t.message}</p>
                <p className="text-[11px] text-zinc-400">{new Date(t.createdAt).toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
