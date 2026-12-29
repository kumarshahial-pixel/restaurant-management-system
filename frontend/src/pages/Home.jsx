import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Flame, CalendarCheck, UtensilsCrossed, Award, ArrowRight, Sparkles, Star } from 'lucide-react';
import api from '../api/axios';
import FoodCard from '../components/FoodCard';

const diningAreas = [
  { name: 'Indoor Dining', desc: '2, 4, 6 & 8-seater plush AC tables', img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=80' },
  { name: 'Outdoor Dining', desc: 'Open-air & breezy garden courtyard seating', img: 'https://images.unsplash.com/photo-1533777857889-4be7c70b33f7?auto=format&fit=crop&w=700&q=80' },
  { name: 'Private Cabin', desc: 'Couple, Family & Group private dining cabins', img: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=700&q=80' },
];

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [todayMenu, setTodayMenu] = useState(null);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    api.get('/foods?featured=true&availableOnly=true').then(({ data }) => setFeatured(data.slice(0, 6))).catch(() => {});
    api.get('/daily-menus/today').then(({ data }) => setTodayMenu(data)).catch(() => {});
    api.get('/reviews').then(({ data }) => setReviews(data.slice(0, 3))).catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative bg-[#2D1B14] text-white overflow-hidden">
        <div className="absolute inset-0 opacity-35">
          <img
            src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1600&q=80"
            alt="Chilli Express Dining"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D]/85 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 lg:py-28 grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-5 sm:space-y-6"
          >
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FACC15]/20 border border-[#FACC15]/50 text-[#FACC15] text-xs font-extrabold uppercase tracking-wider">
              <Flame className="w-4 h-4 text-[#FACC15]" /> Chilli Express • Daniyawan (Patna)
            </span>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              Bold Spices. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FACC15] via-amber-300 to-red-400">
                Unforgettable Dining.
              </span>
            </h1>
            <p className="text-amber-50/90 text-base sm:text-lg max-w-xl leading-relaxed">
              Fresh Soups, Chowmein, Rolls, Charcoal Kababs, Dum Biryanis &amp; Curries. Home Delivery from 11 AM to 9 PM — Flat 10% OFF on orders ₹1500+!
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/veg-menu"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-all shadow-lg"
              >
                Pure Veg Menu
              </Link>
              <Link
                to="/non-veg-menu"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl btn-chilli font-bold text-sm shadow-lg"
              >
                <UtensilsCrossed className="w-4 h-4" /> Non-Veg Menu
              </Link>
              <Link
                to="/reserve"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 backdrop-blur border border-white/20 text-white font-bold text-sm hover:bg-white/20 transition-all"
              >
                <CalendarCheck className="w-4 h-4 text-orange-400" /> Book a Table
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="hidden lg:block"
          >
            <div className="relative rounded-3xl overflow-hidden border border-white/10 shadow-2xl">
              <img
                src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80"
                alt="Signature Curry"
                className="w-full h-[420px] object-cover"
              />
              {todayMenu && (
                <div className="absolute bottom-4 left-4 right-4 bg-zinc-950/85 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">Live Today's Menu</span>
                    <p className="font-bold text-white">{todayMenu.title}</p>
                    <p className="text-xs text-zinc-400">{todayMenu.items?.length || 0} freshly published dishes</p>
                  </div>
                  <Link to="/todays-menu" className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700">
                    Order Now
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Featured Dishes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-red-600">Chef's Signatures</span>
            <h2 className="text-3xl font-extrabold mt-1">Most Loved Dishes</h2>
          </div>
          <Link to="/menu" className="inline-flex items-center gap-1.5 text-sm font-bold text-red-600 hover:text-orange-500">
            View Full Menu <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featured.map((food) => (
            <FoodCard key={food._id} food={food} />
          ))}
        </div>
      </section>

      {/* Dining Areas */}
      <section className="bg-zinc-50 dark:bg-zinc-900/50 py-16 border-y border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-orange-500">6 Curated Ambiences</span>
            <h2 className="text-3xl font-extrabold mt-1">Reserve Your Perfect Space</h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">
              From intimate rooftop tables to private celebration rooms with pre-ordered courses.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {diningAreas.map((area) => (
              <Link
                key={area.name}
                to="/reserve"
                className="group relative rounded-2xl overflow-hidden h-64 shadow-md"
              >
                <img src={area.img} alt={area.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-6 flex flex-col justify-end">
                  <h3 className="text-xl font-bold text-white">{area.name}</h3>
                  <p className="text-xs text-zinc-300 mt-1">{area.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Loyalty & Membership Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-3xl bg-gradient-to-r from-[#2D1B14] via-[#7F1D1D] to-[#2D1B14] text-white p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8 border border-[#FACC15]/30">
          <div className="space-y-3 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Award className="w-4 h-4" /> Chilli Express Rewards
            </span>
            <h2 className="text-3xl font-extrabold">Silver, Gold & Platinum Privileges</h2>
            <p className="text-sm text-zinc-300">
              Earn loyalty points on every order, unlock up to 15% VIP discounts, free express delivery, and invite friends for +150 bonus points!
            </p>
          </div>
          <Link
            to="/profile"
            className="shrink-0 px-6 py-3.5 rounded-xl bg-white text-zinc-950 font-bold text-sm hover:bg-orange-400 hover:text-white transition-colors inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" /> Check My Rewards
          </Link>
        </div>
      </section>

      {/* Reviews */}
      {reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-12">
          <h2 className="text-2xl font-extrabold mb-6">What Our Guests Say</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {reviews.map((r) => (
              <div key={r._id} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-zinc-700 dark:text-zinc-300">"{r.comment}"</p>
                <p className="text-xs font-bold text-zinc-500">— {r.user?.name || 'Guest'}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
