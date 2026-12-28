import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Heart,
  Sun,
  Moon,
  Menu,
  X,
  User,
  LogOut,
  LayoutDashboard,
  Globe,
  Sparkles,
  ChevronDown,
  KeyRound,
  CalendarCheck,
} from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import api from '../api/axios';

const labels = {
  en: {
    home: 'Home',
    todaysMenu: "Today's Menu",
    menu: 'Full Menu',
    myOrders: 'My Orders',
    support: 'Customer Support',
    reserve: 'Book Table',
    about: 'About',
    contact: 'Contact',
  },
  hi: {
    home: 'होम',
    todaysMenu: 'आज का मेनू',
    menu: 'पूरा मेनू',
    myOrders: 'मेरे ऑर्डर',
    support: 'कस्टमर सपोर्ट',
    reserve: 'टेबल बुक करें',
    about: 'हमारे बारे में',
    contact: 'संपर्क करें',
  },
};

export default function Navbar() {
  const { user, logout, darkMode, setDarkMode, lang, setLang } = useAuth();
  const { totalCount } = useCart();
  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const profileMenuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = () => {
    setProfileMenuOpen(false);
    setOpen(false);
    const redirectPath = user?.role === 'admin' ? '/admin/login' : '/login';
    logout();
    navigate(redirectPath, { replace: true });
  };

  useEffect(() => {
    api
      .get('/admin/settings')
      .then(({ data }) => {
        if (data?.announcement?.isActive) setAnnouncement(data.announcement.text);
      })
      .catch(() => {});
  }, []);

  const t = labels[lang] || labels.en;

  const dashboardRoute =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'staff'
      ? '/staff'
      : user?.role === 'kitchen'
      ? '/kitchen'
      : null;

  const navLinks = [
    { to: '/', label: t.home },
    { to: '/veg-menu', label: 'Pure Veg' },
    { to: '/non-veg-menu', label: 'Non-Veg' },
    { to: '/menu', label: t.menu },
    { to: '/my-orders', label: t.myOrders },
    { to: '/reserve', label: t.reserve },
    { to: '/support', label: t.support },
  ];

  if (!user) return null;

  return (
    <header className="sticky top-0 z-40 w-full">
      {announcement && (
        <div className="bg-gradient-to-r from-red-700 via-red-600 to-orange-500 text-white text-xs font-medium py-1.5 px-4 text-center flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{announcement}</span>
        </div>
      )}
      <nav className="bg-white/90 dark:bg-zinc-950/90 backdrop-blur-lg border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>

          <div className="hidden lg:flex items-center gap-6">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `text-sm font-semibold transition-colors ${
                    isActive
                      ? 'text-red-600'
                      : 'text-zinc-700 dark:text-zinc-300 hover:text-red-600 dark:hover:text-red-500'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              title="Switch Language"
              className="p-2 rounded-lg text-xs font-bold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1"
            >
              <Globe className="w-4 h-4 text-orange-500" />
              <span className="uppercase">{lang}</span>
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              title="Toggle Theme"
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-700" />}
            </button>

            {user && (
              <Link
                to="/wishlist"
                className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 hidden sm:flex"
                title="Wishlist"
              >
                <Heart className="w-4 h-4 text-red-500" />
              </Link>
            )}

            <Link
              to="/cart"
              className="relative p-2 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white hover:bg-red-600 transition-colors"
              title="Shopping Cart"
            >
              <ShoppingBag className="w-4 h-4" />
              {totalCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-orange-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  {totalCount}
                </span>
              )}
            </Link>

            {dashboardRoute && (
              <Link
                to={dashboardRoute}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                {user.role.toUpperCase()}
              </Link>
            )}

            {user ? (
              <div className="hidden sm:block relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                >
                  <User className="w-3.5 h-3.5 text-red-600" />
                  <span>{user.name.split(' ')[0]}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${profileMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {profileMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-zinc-900 border border-[#EAD8C8] dark:border-zinc-800 shadow-xl py-2 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                      <p className="text-sm font-extrabold text-[#2D1B14] dark:text-white truncate">{user.name}</p>
                      <p className="text-xs text-[#6B4F43] dark:text-zinc-400 truncate">{user.email}</p>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#2D1B14] dark:text-zinc-200 hover:bg-[#FFF8F0] dark:hover:bg-zinc-800 hover:text-[#B91C1C]"
                    >
                      <User className="w-4 h-4 text-[#B91C1C]" />
                      Profile &amp; Account Settings
                    </Link>
                    <Link
                      to="/change-password"
                      onClick={() => setProfileMenuOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#2D1B14] dark:text-zinc-200 hover:bg-[#FFF8F0] dark:hover:bg-zinc-800 hover:text-[#B91C1C]"
                    >
                      <KeyRound className="w-4 h-4 text-[#B91C1C]" />
                      Change Password
                    </Link>
                    <Link
                      to="/my-orders"
                      onClick={() => setProfileMenuOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#2D1B14] dark:text-zinc-200 hover:bg-[#FFF8F0] dark:hover:bg-zinc-800 hover:text-[#B91C1C]"
                    >
                      <ShoppingBag className="w-4 h-4 text-[#B91C1C]" />
                      My Orders
                    </Link>
                    <Link
                      to="/my-bookings"
                      onClick={() => setProfileMenuOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#2D1B14] dark:text-zinc-200 hover:bg-[#FFF8F0] dark:hover:bg-zinc-800 hover:text-[#B91C1C]"
                    >
                      <CalendarCheck className="w-4 h-4 text-[#B91C1C]" />
                      My Bookings
                    </Link>
                    <div className="my-1.5 border-t border-zinc-100 dark:border-zinc-800" />
                    <button
                      type="button"
                      onClick={handleLogout}
                      role="menuitem"
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-extrabold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors"
              >
                Sign In
              </Link>
            )}

            <button
              onClick={() => setOpen(!open)}
              className="lg:hidden p-2 rounded-lg border border-zinc-200 dark:border-zinc-800"
            >
              {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {open && (
          <div className="lg:hidden border-t border-zinc-200 dark:border-zinc-800 px-4 py-4 space-y-2 bg-white dark:bg-zinc-950">
            {navLinks.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="block py-2 px-3 rounded-lg text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900"
              >
                {l.label}
              </NavLink>
            ))}
            {user && (
              <>
                <Link to="/my-orders" onClick={() => setOpen(false)} className="block py-2 px-3 rounded-lg text-sm font-semibold">
                  My Orders
                </Link>
                <Link to="/my-bookings" onClick={() => setOpen(false)} className="block py-2 px-3 rounded-lg text-sm font-semibold">
                  My Bookings
                </Link>
                <Link to="/profile" onClick={() => setOpen(false)} className="block py-2 px-3 rounded-lg text-sm font-semibold">
                  Profile &amp; Account Settings
                </Link>
                <Link to="/change-password" onClick={() => setOpen(false)} className="block py-2 px-3 rounded-lg text-sm font-semibold">
                  Change Password
                </Link>
                {dashboardRoute && (
                  <Link
                    to={dashboardRoute}
                    onClick={() => setOpen(false)}
                    className="block py-2 px-3 rounded-lg text-sm font-bold bg-red-600 text-white"
                  >
                    Open {user.role.toUpperCase()} Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 py-2 px-3 rounded-lg text-sm font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                >
                  <LogOut className="w-4 h-4" /> Logout
                </button>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
