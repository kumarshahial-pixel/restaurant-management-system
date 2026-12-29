import { useEffect, useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send, ExternalLink, Instagram, Facebook, Twitter, MessageCircle, UserCheck } from 'lucide-react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

export default function Contact() {
  const { addToast } = useSocket();
  const [sent, setSent] = useState(false);
  const [settings, setSettings] = useState({
    restaurantName: 'Chilli Express',
    contactPhone: '9128666600',
    contactEmail: 'chilliexpress.patna@gmail.com',
    address: 'New Bypass Road, NH-30A, Daniyawan (Patna)',
    googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Daniyawan+Patna+Bihar+India',
    openingTime: '11:00',
    closingTime: '21:00',
  });

  useEffect(() => {
    api.get('/admin/settings').then(({ data }) => {
      if (data) setSettings((prev) => ({ ...prev, ...data }));
    }).catch(() => {});
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    addToast('Message Received', 'Thank you! Our Chilli Express team will reach out shortly.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-2 gap-10">
      <div className="space-y-6">
        <span className="text-xs font-bold uppercase tracking-widest text-red-600">Get In Touch</span>
        <h1 className="text-4xl font-extrabold">Contact CHILLI EXPRESS</h1>
        <p className="text-base text-zinc-600 dark:text-zinc-300">
          Planning a private cabin celebration, family dinner, or home delivery order in Daniyawan, Patna? Reach out to Chilli Express directly.
        </p>

        <div className="space-y-4 text-sm">
          <a
            href={`tel:+91${String(settings.contactPhone || '9128666600').replace(/\D/g, '').slice(-10)}`}
            className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex items-center gap-3 hover:border-red-600 transition-colors"
          >
            <Phone className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <p className="font-bold text-base">Chilli Express Order &amp; Support Desk</p>
              <p className="text-red-600 font-bold">+91 91286 66600 — Click to Call</p>
            </div>
          </a>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 flex items-center gap-3">
              <UserCheck className="w-5 h-5 text-[#EAB308] shrink-0" />
              <div>
                <p className="font-bold text-sm">Manager</p>
                <p className="text-xs font-extrabold text-[#2D1B14] dark:text-[#FACC15]">Anish Kumar</p>
              </div>
            </div>
            <a
              href="https://wa.me/919128666600"
              target="_blank"
              rel="noreferrer"
              className="p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-3 transition-colors"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="font-bold text-sm">WhatsApp Support</p>
                <p className="text-xs opacity-90">+91 91286 66600</p>
              </div>
            </a>
          </div>

          <a
            href={`mailto:${settings.contactEmail}`}
            className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3 hover:border-red-600 transition-colors"
          >
            <Mail className="w-5 h-5 text-orange-500 shrink-0" />
            <div>
              <p className="font-bold text-base">Restaurant Email</p>
              <p className="text-zinc-500">{settings.contactEmail}</p>
            </div>
          </a>

          <a
            href={settings.googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 hover:border-red-600 transition-colors"
          >
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                <p className="font-bold text-base">Location</p>
                <p className="text-zinc-500">{settings.address}</p>
              </div>
            </div>
            <span className="text-xs font-bold text-red-600 flex items-center gap-1 shrink-0">
              Google Maps <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </a>

          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
            <Clock className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-base">Opening Hours</p>
              <p className="text-zinc-500">Open Daily: {settings.openingTime} – {settings.closingTime}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" className="p-3 rounded-xl bg-zinc-900 text-white hover:bg-red-600 transition-colors"><Instagram className="w-4 h-4" /></a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" className="p-3 rounded-xl bg-zinc-900 text-white hover:bg-red-600 transition-colors"><Facebook className="w-4 h-4" /></a>
            <a href="https://x.com" target="_blank" rel="noreferrer" className="p-3 rounded-xl bg-zinc-900 text-white hover:bg-red-600 transition-colors"><Twitter className="w-4 h-4" /></a>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-8 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit shadow-lg">
        <h2 className="text-2xl font-extrabold">Send a Message</h2>
        {sent ? (
          <div className="p-6 rounded-2xl bg-emerald-500/10 text-emerald-600 text-sm font-bold text-center">
            Thank you! Your inquiry has been received by the Chilli Express team.
          </div>
        ) : (
          <>
            <input required placeholder="Your Name" className="w-full px-4 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            <input required type="email" placeholder="Your Email" className="w-full px-4 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            <input placeholder="Phone Number" className="w-full px-4 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            <textarea required rows={4} placeholder="How can we help you?" className="w-full px-4 py-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none" />
            <button type="submit" className="w-full py-3.5 rounded-xl btn-chilli font-bold text-sm flex items-center justify-center gap-2">
              <Send className="w-4 h-4" /> Send Message
            </button>
          </>
        )}
      </form>
    </div>
  );
}
