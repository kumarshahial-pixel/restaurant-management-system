import { useState } from 'react';
import { MessageCircle, X, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const BOT_RESPONSES = [
  { match: /menu|today|food|dish/i, reply: "You can view Today's Published Menu at /todays-menu or browse all dishes on /menu!" },
  { match: /book|table|reserv|seat/i, reply: 'We offer Indoor, Outdoor, Rooftop, VIP, Premium & Private Dining! Visit /reserve to pick your table and time slot.' },
  { match: /coupon|discount|offer|code/i, reply: 'Try CHILLI20 (20% off above ₹499) or WELCOME100 (₹100 off above ₹399) at Checkout!' },
  { match: /contact|phone|call|address|location/i, reply: 'Chilli Express (New Bypass Road, NH-30A, Daniyawan, Patna) can be reached at 9128666600.' },
  { match: /time|open|hour|close|delivery/i, reply: 'Chilli Express delivery is available daily from 11:00 AM to 9:00 PM. Get Flat 10% OFF on home delivery orders of ₹1500 or above!' },
  { match: /pay|razorpay|cod|cash/i, reply: 'We support both secure Razorpay online payments and Cash on Delivery (COD).' },
];

export default function ChatbotWidget() {
  const { user } = useAuth();
  const { totalCount } = useCart();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Namaste! Welcome to Chilli Express. Ask me about today’s menu, table bookings, coupons, or timings!' },
  ]);

  if (!user) return null;

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const userMsg = input.trim();
    const matched = BOT_RESPONSES.find((b) => b.match.test(userMsg));
    const reply =
      matched?.reply ||
      'Thanks for reaching out! For custom requests or party bookings, call Chilli Express at 9128666600.';

    setMessages((prev) => [...prev, { from: 'user', text: userMsg }, { from: 'bot', text: reply }]);
    setInput('');
  };

  return (
    <div className={`fixed right-4 sm:right-5 z-40 ${totalCount > 0 ? 'bottom-24 md:bottom-5' : 'bottom-5'}`}>
      {open ? (
        <div className="w-[calc(100vw-2rem)] max-w-sm bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col">
          <div className="bg-gradient-to-r from-red-600 to-orange-500 text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-sm">Chilli Express Assistant</p>
              <p className="text-[11px] opacity-90">Instant Support • Online</p>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 hover:bg-white/20 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 h-72 overflow-y-auto space-y-2.5 text-xs">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-xl ${
                    m.from === 'user'
                      ? 'bg-red-600 text-white'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={sendMessage} className="p-2 border-t border-zinc-200 dark:border-zinc-800 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about menu, tables, offers..."
              className="flex-1 text-xs px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 outline-none"
            />
            <button type="submit" className="p-2 rounded-xl bg-red-600 text-white hover:bg-red-700">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="p-3.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-xl hover:scale-105 transition-transform flex items-center gap-2"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-xs font-bold pr-1 hidden sm:inline">Help</span>
        </button>
      )}
    </div>
  );
}
