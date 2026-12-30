import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, Flame, Clock, ShoppingBag, ArrowLeft } from 'lucide-react';
import api from '../api/axios';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function FoodDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { addToast } = useSocket();

  const [food, setFood] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedCustom, setSelectedCustom] = useState({});
  const [instructions, setInstructions] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  useEffect(() => {
    api.get(`/foods/${id}`).then(({ data }) => {
      setFood(data);
      const availVars = Array.isArray(data.variants) ? data.variants.filter((v) => v.isAvailable !== false) : [];
      if (availVars.length === 1) setSelectedVariant(availVars[0]);
      else setSelectedVariant(null);
      const defaults = {};
      (data.customizations || []).forEach((c) => {
        if (c.options?.length > 0) defaults[c.name] = c.options[0];
      });
      setSelectedCustom(defaults);
    });
    api.get(`/reviews?foodId=${id}`).then(({ data }) => setReviews(data));
  }, [id]);

  if (!food) return <div className="py-20 text-center text-zinc-500">Loading dish details...</div>;

  const availableVariants = Array.isArray(food.variants) ? food.variants.filter((v) => v.isAvailable !== false) : [];
  const hasVariants = availableVariants.length > 0;
  const basePrice = selectedVariant
    ? Number(selectedVariant.price)
    : hasVariants
    ? Math.min(...availableVariants.map((v) => Number(v.price) || 0))
    : food.discountPrice > 0
    ? food.discountPrice
    : food.price;
  const customArr = Object.entries(selectedCustom).map(([name, opt]) => ({
    name,
    option: opt.label,
    extraPrice: opt.extraPrice || 0,
  }));
  const unitTotal = basePrice + customArr.reduce((s, c) => s + c.extraPrice, 0);

  const handleAdd = () => {
    if (hasVariants && availableVariants.length > 1 && !selectedVariant) {
      addToast('Select Variant', 'Please select a size/variant before adding to cart.', 'info');
      return;
    }
    const chosenPortion = selectedVariant ? selectedVariant.name : 'Regular';
    if (!user) {
      localStorage.setItem(
        'chilli_pending_action',
        JSON.stringify({
          type: 'ADD_TO_CART',
          food,
          quantity,
          customizations: customArr,
          specialInstructions: instructions,
          portion: chosenPortion,
          selectedVariant,
          returnTo: `/food/${food._id}`,
        })
      );
      addToast('Sign In Required', 'Please log in to add this dish to your cart.', 'info');
      navigate('/login');
      return;
    }
    addToCart(food, quantity, customArr, instructions, chosenPortion, selectedVariant);
    addToast('Added to Cart', `${quantity}x ${food.name}${chosenPortion !== 'Regular' ? ` (${chosenPortion})` : ''} added!`, 'success');
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Sign In Required', 'Please log in to submit a review.', 'info');
      return;
    }
    const { data } = await api.post('/reviews', { foodId: food._id, rating, comment });
    setReviews((prev) => [data, ...prev]);
    setComment('');
    addToast('Review Submitted', 'Thank you for your feedback!', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-600 hover:text-red-600">
        <ArrowLeft className="w-4 h-4" /> Back to Menu
      </button>

      <div className="grid md:grid-cols-2 gap-6 sm:gap-10">
        <img src={food.image} alt={food.name} className="w-full h-64 sm:h-96 object-cover rounded-3xl shadow-xl" />

        <div className="space-y-5">
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-red-600/10 text-red-600">{food.dietaryType}</span>
            <span className="flex items-center gap-1 text-orange-500"><Flame className="w-4 h-4" /> {food.spiceLevel}</span>
            <span className="flex items-center gap-1 text-zinc-500"><Clock className="w-4 h-4" /> {food.prepTimeMinutes} mins</span>
            <span className="flex items-center gap-1 text-amber-500"><Star className="w-4 h-4 fill-amber-400" /> {food.rating} ({reviews.length})</span>
          </div>

          <h1 className="text-3xl font-extrabold">{food.name}</h1>
          <p className="text-zinc-600 dark:text-zinc-300 text-sm leading-relaxed">{food.description}</p>
          {food.ingredients?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {food.ingredients.map((ing) => (
                <span key={ing} className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {ing}
                </span>
              ))}
            </div>
          )}

          <div className="text-2xl font-extrabold text-red-600">
            {hasVariants && !selectedVariant ? `From ₹${unitTotal}` : `₹${unitTotal}`}
            {!hasVariants && food.discountPrice > 0 && <span className="ml-2 text-base line-through text-zinc-400">₹{food.price}</span>}
          </div>

          {hasVariants && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Select Size / Variant *
              </p>
              <div className="flex flex-wrap gap-2">
                {availableVariants.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 ${
                      selectedVariant?.name === v.name
                        ? 'border-red-600 bg-red-600/10 text-red-600'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {v.name} • ₹{v.price}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(food.customizations || []).map((group) => (
            <div key={group.name} className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">{group.name}</p>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => (
                  <button
                    key={opt.label}
                    onClick={() => setSelectedCustom((p) => ({ ...p, [group.name]: opt }))}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      selectedCustom[group.name]?.label === opt.label
                        ? 'border-red-600 bg-red-600/10 text-red-600'
                        : 'border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    {opt.label} {opt.extraPrice > 0 ? `(+₹${opt.extraPrice})` : ''}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
              Special Cooking Instructions
            </label>
            <input
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Less oil, extra spicy, no onions..."
              className="w-full px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm outline-none"
            />
          </div>

          <div className="flex items-center gap-4 pt-2">
            <div className="flex items-center border border-zinc-200 dark:border-zinc-800 rounded-xl">
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="px-4 py-2.5 font-bold">-</button>
              <span className="px-3 font-bold text-sm">{quantity}</span>
              <button onClick={() => setQuantity(quantity + 1)} className="px-4 py-2.5 font-bold">+</button>
            </div>
            <button
              onClick={handleAdd}
              disabled={food.isOutOfStock}
              className="flex-1 py-3.5 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700 disabled:opacity-40 flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" /> Add to Cart • ₹{unitTotal * quantity}
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="grid md:grid-cols-2 gap-8 pt-6 border-t border-zinc-200 dark:border-zinc-800">
        <div className="space-y-4">
          <h2 className="text-xl font-extrabold">Customer Reviews</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-zinc-500">No reviews yet. Be the first to review!</p>
          ) : (
            reviews.map((r) => (
              <div key={r._id} className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">{r.user?.name || 'Guest'}</span>
                  <span className="text-amber-500 text-xs font-bold">★ {r.rating}/5</span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-300">{r.comment}</p>
                {r.managerReply && (
                  <p className="text-xs text-orange-500 bg-orange-500/10 p-2 rounded-lg mt-2">
                    <b>Chilli Express Reply:</b> {r.managerReply}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        <form onSubmit={submitReview} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 h-fit">
          <h3 className="font-bold text-lg">Write a Review</h3>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                type="button"
                key={star}
                onClick={() => setRating(star)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${rating >= star ? 'bg-amber-400 text-black' : 'bg-zinc-100 dark:bg-zinc-800'}`}
              >
                ★ {star}
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your taste experience..."
            className="w-full p-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-sm outline-none"
          />
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700">
            Submit Review
          </button>
        </form>
      </div>
    </div>
  );
}
