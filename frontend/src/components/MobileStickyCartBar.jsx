import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const HIDDEN_PREFIXES = ['/cart', '/checkout', '/order-confirmation', '/admin', '/staff', '/kitchen', '/login', '/register', '/forgot-password', '/verify-otp', '/reset-password'];

export default function MobileStickyCartBar() {
  const { totalCount, subtotal } = useCart();
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (!user || totalCount <= 0) return null;
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  return (
    <div
      className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-2 pb-[calc(0.65rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-black/25 to-transparent pointer-events-none"
      role="region"
      aria-label="Mobile Cart Summary"
    >
      <Link
        to="/cart"
        className="pointer-events-auto w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-[#2D1B14] text-white border-2 border-[#FACC15] shadow-2xl active:scale-[0.99] transition-transform"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#B91C1C] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-[#FACC15]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#FACC15] leading-tight">
              {totalCount} {totalCount === 1 ? 'Item' : 'Items'} | ₹{subtotal}
            </p>
            <p className="text-[11px] text-amber-100/80 truncate">Ready for checkout</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FACC15] text-[#2D1B14] text-xs font-extrabold shrink-0">
          View Cart <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </Link>
    </div>
  );
}
