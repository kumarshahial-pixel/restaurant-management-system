import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Heart, Plus, Minus, Star, Flame, Sparkles, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function FoodCard({ food }) {
  const { addToCart } = useCart();
  const { user, toggleWishlist } = useAuth();
  const { addToast } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const availableVariants = Array.isArray(food.variants)
    ? food.variants.filter((v) => v.isAvailable !== false)
    : [];
  const hasVariants = availableVariants.length > 0;
  const hasHalfFull = !hasVariants && Boolean(food.halfPrice > 0 && (food.fullPrice > 0 || food.price > 0));
  const [selectedVariant, setSelectedVariant] = useState(
    hasVariants && availableVariants.length === 1 ? availableVariants[0] : null
  );
  const [variantError, setVariantError] = useState(false);
  const [portion, setPortion] = useState(hasHalfFull ? 'Full' : 'Regular');
  const [qty, setQty] = useState(1);

  const isWishlisted = user?.wishlist?.some((w) => (w._id || w) === food._id);
  const fullPrice = food.fullPrice > 0 ? food.fullPrice : food.price;
  const minVariantPrice = hasVariants ? Math.min(...availableVariants.map((v) => Number(v.price) || 0)) : 0;
  const effectivePrice = hasVariants
    ? selectedVariant
      ? Number(selectedVariant.price)
      : minVariantPrice
    : hasHalfFull
    ? portion === 'Half'
      ? food.halfPrice
      : fullPrice
    : food.discountPrice > 0
    ? food.discountPrice
    : food.price;

  const isVeg = food.dietaryType === 'Pure Veg' || food.dietaryType === 'Veg' || food.dietaryType === 'Vegan';
  const isOther = food.dietaryType === 'Other';
  const dotColor = isVeg
    ? 'border-emerald-600 text-emerald-600'
    : isOther
    ? 'border-amber-500 text-amber-500'
    : 'border-red-600 text-red-600';
  const unavailable = food.isOutOfStock || !food.isAvailable || (Array.isArray(food.variants) && food.variants.length > 0 && availableVariants.length === 0);

  const handleAdd = () => {
    if (unavailable) return;
    if (hasVariants && availableVariants.length > 1 && !selectedVariant) {
      setVariantError(true);
      addToast('Select Variant', `Please select a size/variant for ${food.name} first.`, 'info');
      return;
    }
    const chosenPortion = selectedVariant ? selectedVariant.name : portion;
    if (!user) {
      localStorage.setItem(
        'chilli_pending_action',
        JSON.stringify({
          type: 'ADD_TO_CART',
          food,
          quantity: qty,
          customizations: [],
          specialInstructions: '',
          portion: chosenPortion,
          selectedVariant,
          returnTo: location.pathname,
        })
      );
      addToast('Sign In Required', 'Please log in to add items to your cart.', 'info');
      navigate('/login');
      return;
    }
    addToCart(food, qty, [], '', chosenPortion, selectedVariant);
    addToast(
      'Added to Cart',
      `${qty}× ${food.name}${chosenPortion !== 'Regular' ? ` (${chosenPortion})` : ''} added.`,
      'success'
    );
    setVariantError(false);
    setQty(1);
  };

  return (
    <div className="group card-chilli bg-white dark:bg-[#231510] rounded-2xl border border-[#EAD8C8] dark:border-zinc-800 overflow-hidden shadow-sm flex flex-col">
      <div className="relative h-52 overflow-hidden bg-[#FFF8F0] dark:bg-zinc-900">
        <Link to={`/food/${food._id}`}>
          <img
            src={food.image}
            alt={food.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src =
                'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80';
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </Link>

        {unavailable && (
          <div className="absolute inset-0 bg-[#2D1B14]/70 flex items-center justify-center">
            <span className="px-3.5 py-1.5 bg-red-600 text-white text-xs font-extrabold uppercase tracking-wider rounded-full shadow">
              Currently Unavailable
            </span>
          </div>
        )}

        <button
          onClick={async () => {
            if (!user) {
              addToast('Sign In Required', 'Please sign in to save favorites.', 'info');
              navigate('/login');
              return;
            }
            await toggleWishlist(food._id);
          }}
          className="absolute top-3 right-3 p-2 rounded-full bg-white/95 dark:bg-zinc-900/95 shadow hover:scale-110 transition-transform"
          aria-label="Toggle wishlist"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-red-600 text-red-600' : 'text-[#2D1B14] dark:text-zinc-300'}`}
          />
        </button>

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-md bg-white/95 dark:bg-zinc-900/95 text-[11px] font-extrabold text-[#2D1B14] dark:text-white flex items-center gap-1.5 shadow">
            <span className={`w-3.5 h-3.5 border-2 rounded-xs flex items-center justify-center ${dotColor}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
            </span>
            {isVeg ? 'Veg' : isOther ? 'Other' : 'Non-Veg'}
          </span>

          {food.isBestseller && (
            <span className="px-2 py-1 rounded-md bg-[#FACC15] text-[#2D1B14] text-[10px] font-extrabold shadow">
              Bestseller
            </span>
          )}
          {food.isTodaysSpecial && (
            <span className="px-2 py-1 rounded-md bg-red-600 text-white text-[10px] font-extrabold shadow flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5" /> Special
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-3.5">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#785C50] dark:text-zinc-400 mb-1">
            <span className="uppercase tracking-wide">{food.category?.name || 'Special'}</span>
            <span className="flex items-center gap-1 font-bold text-amber-500">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> {food.rating || 4.6}
            </span>
          </div>
          <Link to={`/food/${food._id}`}>
            <h3 className="font-extrabold text-lg text-[#2D1B14] dark:text-white group-hover:text-red-600 transition-colors line-clamp-1">
              {food.name}
            </h3>
          </Link>
          <p className="text-sm text-[#6B4F43] dark:text-zinc-400 line-clamp-2 mt-1">{food.description}</p>
        </div>

        {hasVariants && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className={variantError && !selectedVariant ? 'text-red-600 animate-pulse' : 'text-[#6B4F43] dark:text-zinc-400'}>
                {availableVariants.length > 1 && !selectedVariant ? 'Select Variant *' : 'Variant'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {availableVariants.map((v) => {
                const active = selectedVariant?.name === v.name;
                return (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => {
                      setSelectedVariant(v);
                      setVariantError(false);
                    }}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-all ${
                      active
                        ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                        : variantError
                        ? 'border-red-400 text-[#4B362E] dark:text-zinc-300'
                        : 'border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300 hover:border-red-400'
                    }`}
                  >
                    {v.name} • ₹{v.price}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hasHalfFull && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPortion('Half')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-all ${
                portion === 'Half'
                  ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                  : 'border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              Half • ₹{food.halfPrice}
            </button>
            <button
              type="button"
              onClick={() => setPortion('Full')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold border-2 transition-all ${
                portion === 'Full'
                  ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                  : 'border-[#EAD8C8] dark:border-zinc-700 text-[#4B362E] dark:text-zinc-300'
              }`}
            >
              Full • ₹{fullPrice}
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F0E2D6] dark:border-zinc-800">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-[#2D1B14] dark:text-white">
                {hasVariants && !selectedVariant ? `From ₹${effectivePrice}` : `₹${effectivePrice}`}
              </span>
              {!hasVariants && !hasHalfFull && food.discountPrice > 0 && (
                <span className="text-xs line-through text-zinc-400">₹{food.price}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
              <span className="text-orange-600 flex items-center gap-0.5">
                <Flame className="w-3 h-3" /> {food.spiceLevel}
              </span>
              <span className="text-emerald-600">• {unavailable ? 'Out of Stock' : 'Available'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl border border-[#EAD8C8] dark:border-zinc-700 bg-[#FFF8F0] dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={unavailable}
                className="p-2 text-[#2D1B14] dark:text-zinc-200 hover:text-red-600 disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-xs font-extrabold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                disabled={unavailable}
                className="p-2 text-[#2D1B14] dark:text-zinc-200 hover:text-red-600 disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={handleAdd}
              disabled={unavailable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl btn-chilli text-xs font-extrabold disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingBag className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
