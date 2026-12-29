import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight, ArrowLeft } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { cartItems, updateQty, removeFromCart, subtotal, totalCount, tableNumber } = useCart();
  const navigate = useNavigate();

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 sm:py-20 text-center space-y-4">
        <ShoppingBag className="w-14 h-14 text-zinc-400 mx-auto" />
        <h1 className="text-2xl font-extrabold">Your Cart is Empty</h1>
        <p className="text-sm text-zinc-500">Explore our sizzling tandoori dishes and today&apos;s chef specials.</p>
        <Link to="/menu" className="inline-block px-6 py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700">
          Browse Full Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-28 md:pb-10 space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Shopping Cart</h1>
          <p className="text-xs text-zinc-500 mt-0.5">{totalCount} {totalCount === 1 ? 'item' : 'items'} in your cart</p>
        </div>
        <div className="flex items-center gap-2">
          {tableNumber && (
            <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 text-xs font-bold">
              Table {tableNumber}
            </span>
          )}
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold hover:border-red-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Add More
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 lg:gap-8">
        <div className="lg:col-span-2 space-y-3 sm:space-y-4">
          {cartItems.map((item) => (
            <div
              key={item.key}
              className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <img src={item.image} alt={item.name} className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm sm:text-base truncate">{item.name}</h3>
                  {item.customizations?.length > 0 && (
                    <p className="text-xs text-zinc-500 truncate">
                      {item.customizations.map((c) => `${c.name}: ${c.option}`).join(' • ')}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="text-xs text-orange-500 italic mt-0.5 truncate">Note: {item.specialInstructions}</p>
                  )}
                  <p className="font-extrabold text-red-600 mt-1">₹{item.price * item.quantity}</p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateQty(item.key, item.quantity - 1)}
                    className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 font-bold text-base active:scale-95"
                    aria-label="Decrease quantity"
                  >
                    -
                  </button>
                  <span className="w-7 text-center text-sm font-extrabold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.key, item.quantity + 1)}
                    className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 font-bold text-base active:scale-95"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCart(item.key)}
                  className="p-2 text-zinc-400 hover:text-red-600"
                  aria-label="Remove item"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit shadow-sm">
          <h2 className="font-bold text-lg">Order Summary</h2>
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500">Items Subtotal ({totalCount})</span>
            <span className="font-extrabold">₹{subtotal}</span>
          </div>
          <p className="text-xs text-zinc-500">GST, delivery charges &amp; coupons are calculated at checkout.</p>
          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="w-full py-3.5 rounded-xl btn-chilli font-extrabold text-sm flex items-center justify-center gap-2 shadow"
          >
            Continue to Checkout <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Sticky Continue / Proceed Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pt-2 pb-[calc(0.65rem+env(safe-area-inset-bottom))] bg-white/95 dark:bg-[#1A110E]/95 backdrop-blur border-t border-[#EAD8C8] dark:border-zinc-800 shadow-2xl">
        <button
          type="button"
          onClick={() => navigate('/checkout')}
          className="w-full py-3.5 px-4 rounded-xl btn-chilli font-extrabold text-sm flex items-center justify-between gap-2 shadow-lg"
        >
          <span>
            {totalCount} {totalCount === 1 ? 'Item' : 'Items'} • ₹{subtotal}
          </span>
          <span className="inline-flex items-center gap-1.5 bg-[#FACC15] text-[#2D1B14] px-3 py-1.5 rounded-lg text-xs font-extrabold">
            Continue <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>
    </div>
  );
}
