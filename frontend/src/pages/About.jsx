import { Award, Flame, ShieldCheck, Phone, UserCheck } from 'lucide-react';

export default function About() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-14">
      <div className="grid md:grid-cols-2 gap-10 items-center">
        <div className="space-y-5">
          <span className="text-xs font-bold uppercase tracking-widest text-red-600">Our Culinary Story</span>
          <h1 className="text-4xl font-extrabold leading-tight">
            Crafted for Spice Lovers. <br /> Engineered for Hospitality.
          </h1>
          <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed text-sm sm:text-base">
            CHILLI EXPRESS blends authentic clay-oven Indian heritage with modern culinary precision. From live daily menus curated every morning to zero-wait table reservations across six distinct dining zones, every detail is designed around guest delight.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40">
              <p className="text-2xl font-extrabold text-red-600">3 Zones</p>
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Indoor, Outdoor & Private Cabins</p>
            </div>
            <div className="p-4 rounded-2xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/40">
              <p className="text-2xl font-extrabold text-orange-500">100%</p>
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Fresh Daily Spice Blends</p>
            </div>
          </div>
        </div>
        <img
          src="https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80"
          alt="Chilli Express Interior"
          className="rounded-3xl shadow-2xl h-80 w-full object-cover"
        />
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#231510] border border-[#EAD8C8] dark:border-zinc-800 space-y-2">
          <UserCheck className="w-7 h-7 text-red-600" />
          <h3 className="font-bold text-lg">Chilli Express Daniyawan</h3>
          <p className="text-sm font-semibold text-red-600">New Bypass Road, NH-30A, Daniyawan (Patna)</p>
          <p className="text-xs text-zinc-500 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> +91 9128666600</p>
          <p className="text-xs text-zinc-500 pt-1">Home Delivery from 11 AM to 9 PM with Flat 10% OFF on orders of ₹1500 or above.</p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <Award className="w-7 h-7 text-orange-500" />
          <h3 className="font-bold text-lg">Developed By</h3>
          <p className="text-sm font-semibold text-red-600">Rohit kumar</p>
          <p className="text-xs text-zinc-500">Full-Stack MERN Stack Developer</p>
          <p className="text-xs text-zinc-500 pt-1">Engineered the real-time ordering, Razorpay verification, and smart reservation platform.</p>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
          <ShieldCheck className="w-7 h-7 text-emerald-600" />
          <h3 className="font-bold text-lg">Quality & Hygiene</h3>
          <p className="text-xs text-zinc-500 pt-1">
            FSSAI-certified kitchen, live order tracking, sanitized tables tracked in real time by our service staff, and contactless QR ordering.
          </p>
        </div>
      </div>
    </div>
  );
}
