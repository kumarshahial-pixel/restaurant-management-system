export default function Logo({ className = '', light = false }) {
  return (
    <div className={`inline-flex items-center gap-1.5 sm:gap-2.5 ${className}`}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-8 h-8 sm:w-9 sm:h-9 shrink-0"
      >
        <rect width="48" height="48" rx="14" fill="url(#chilliGrad)" />
        <path
          d="M28 11C28 11 32 13 33 17C29 17 26 15 26 11H28Z"
          fill="#22c55e"
        />
        <path
          d="M26 14C19 15 14 21 14 28C14 33 18 37 22 37C20 33 21 28 26 24C30 21 32 17 29 14H26Z"
          fill="#ffffff"
        />
        <path
          d="M31 20C34 24 34 31 29 35C27 36.5 24 37 22 37C26 35 28 31 28 27C28 24 29 22 31 20Z"
          fill="#fde047"
          opacity="0.9"
        />
        <defs>
          <linearGradient id="chilliGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop stopColor="#dc2626" />
            <stop offset="1" stopColor="#f97316" />
          </linearGradient>
        </defs>
      </svg>
      <div className="leading-tight min-w-0">
        <span className={`block text-sm sm:text-lg font-extrabold tracking-tight whitespace-nowrap ${light ? 'text-white' : 'text-zinc-900 dark:text-white'}`}>
          CHILLI <span className="text-red-600">EXPRESS</span>
        </span>
        <span className={`block text-[8px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.2em] whitespace-nowrap ${light ? 'text-zinc-400' : 'text-zinc-500'}`}>
          Fire & Fine Dining
        </span>
      </div>
    </div>
  );
}
