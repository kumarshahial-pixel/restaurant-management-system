import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function Cart() {
  const { cartItems, updateQty, removeFromCart, subtotal, tableNumber } = useCart();
  const navigate = useNavigate();

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag className="w-14 h-14 text-zinc-400 mx-auto" />
        <h1 className="text-2xl font-extrabold">Your Cart is Empty</h1>
        <p className="text-sm text-zinc-500">Explore our sizzling tandoori dishes and today's chef specials.</p>
        <Link to="/todays-menu" className="inline-block px-6 py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700">
          Browse Today's Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Shopping Cart</h1>
        {tableNumber && <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-600 text-xs font-bold">Table {tableNumber}</span>}
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cartItems.map((item) => (
            <div key={item.key} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex gap-4 items-center">
              <img src={item.image} alt={item.name} className="w-20 h-20 rounded-xl object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-base truncate">{item.name}</h3>
                {item.customizations?.length > 0 && (
                  <p className="text-xs text-zinc-500">
                    {item.customizations.map((c) => `${c.name}: ${c.option}`).join(' • ')}
                  </p>
                )}
                {item.specialInstructions && (
                  <p className="text-xs text-orange-500 italic mt-0.5">Note: {item.specialInstructions}</p>
                )}
                <p className="font-bold text-red-600 mt-1">₹{item.price * item.quantity}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateQty(item.key, item.quantity - 1)} className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-bold">-</button>
                <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                <button onClick={() => updateQty(item.key, item.quantity + 1)} className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 font-bold">+</button>
                <button onClick={() => removeFromCart(item.key)} className="p-2 text-zinc-400 hover:text-red-600">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit">
          <h2 className="font-bold text-lg">Order Summary</h2>
          <div className="flex justify-between text-sm">
            <span className="text-zinc-500">Items Subtotal</span>
            <span className="font-bold">₹{subtotal}</span>
          </div>
          <p className="text-xs text-zinc-500">GST, delivery charges & coupons are calculated at checkout.</p>
          <button
            onClick={() => navigate('/checkout')}
            className="w-full py-3.5 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700 flex items-center justify-center gap-2"
          >
            Proceed to Checkout <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
