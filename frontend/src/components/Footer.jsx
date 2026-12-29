import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Facebook, Twitter } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';

export default function Footer() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <footer className="bg-[#2D1B14] text-amber-50/90 border-t border-[#4B3025] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-4">
          <Logo light />
          <p className="text-sm text-zinc-400 leading-relaxed">
            Fire-kissed flavors, artisanal Indian & fusion cuisine, real-time online ordering, and luxury table reservations.
          </p>
          <div className="flex items-center gap-3">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-zinc-900 hover:bg-red-600 text-white transition-colors">
              <Instagram className="w-4 h-4" />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-zinc-900 hover:bg-red-600 text-white transition-colors">
              <Facebook className="w-4 h-4" />
            </a>
            <a href="https://x.com" target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-zinc-900 hover:bg-red-600 text-white transition-colors">
              <Twitter className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div>
          <h4 className="text-white font-bold mb-4">Quick Links</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/todays-menu" className="hover:text-orange-400">Today's Published Menu</Link></li>
            <li><Link to="/menu" className="hover:text-orange-400">Full Food Menu</Link></li>
            <li><Link to="/reserve" className="hover:text-orange-400">Table Reservation</Link></li>
            <li><Link to="/my-orders" className="hover:text-orange-400">My Orders &amp; Tracking</Link></li>
            <li><Link to="/my-bookings" className="hover:text-orange-400">My Table Bookings</Link></li>
            <li><Link to="/support" className="hover:text-[#FACC15] font-semibold">Customer Support</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-white font-bold text-base mb-4">Dining Spaces</h4>
          <ul className="space-y-2 text-sm text-zinc-400">
            <li>Indoor Dining (2, 4, 6 & 8-Seater)</li>
            <li>Outdoor Open-Air & Garden Seating</li>
            <li>Private Couple, Family & Group Cabins</li>
            <li>Live Today's Chef Specials</li>
          </ul>
        </div>

        <div className="space-y-3 text-sm">
          <h4 className="text-[#FACC15] font-bold text-base mb-4">Contact &amp; Delivery</h4>
          <p className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-[#FACC15] shrink-0" />
            <a href="tel:+919128666600" className="hover:text-[#FACC15] transition-colors font-semibold">
              Support: +91 91286 66600
            </a>
          </p>
          <p className="text-xs text-amber-200/90">
            Manager: Anish Kumar &bull;{' '}
            <a href="https://wa.me/919128666600" target="_blank" rel="noreferrer" className="text-[#FACC15] hover:underline font-bold">
              WhatsApp Support
            </a>
          </p>
          <p className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#FACC15] shrink-0" />
            <a href="mailto:chilliexpress.patna@gmail.com" className="hover:text-[#FACC15] transition-colors">
              chilliexpress.patna@gmail.com
            </a>
          </p>
          <p className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-[#FACC15] shrink-0 mt-0.5" />
            <a
              href="https://www.google.com/maps/search/?api=1&query=Daniyawan+Patna+Bihar+India"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#FACC15] transition-colors"
            >
              New Bypass Road, NH-30A, Daniyawan (Patna)
            </a>
          </p>
          <p className="text-xs text-amber-200/80 pt-1">Delivery Hours: 11 AM to 9 PM</p>
        </div>
      </div>

      <div className="border-t border-[#4B3025] py-5 pb-16 sm:pb-5 px-4 text-center text-sm text-amber-100/80">
        © {new Date().getFullYear()} <span className="text-white font-bold">CHILLI EXPRESS</span> • New Bypass Road, NH-30A, Daniyawan (Patna) | +91 9128666600 |{' '}
        <span className="text-[#FACC15] font-bold">Developed by Rohit kumar</span>
      </div>
    </footer>
  );
}
