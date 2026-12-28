import { Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import FoodCard from '../components/FoodCard';

export default function Wishlist() {
  const { user } = useAuth();
  const items = user?.wishlist || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-3xl font-extrabold flex items-center gap-2">
        <Heart className="w-7 h-7 text-red-600 fill-red-600" /> My Wishlist
      </h1>
      {items.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500">
          Your wishlist is empty. Tap the heart icon on any dish to save it!
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((food) => (
            <FoodCard key={food._id} food={food} />
          ))}
        </div>
      )}
    </div>
  );
}
