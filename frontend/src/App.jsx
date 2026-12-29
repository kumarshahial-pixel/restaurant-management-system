import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SocketProvider } from './context/SocketContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatbotWidget from './components/ChatbotWidget';
import MobileStickyCartBar from './components/MobileStickyCartBar';

import Home from './pages/Home';
import About from './pages/About';
import TodaysMenu from './pages/TodaysMenu';
import FoodMenu from './pages/FoodMenu';
import DietaryMenuPage from './pages/DietaryMenuPage';
import FoodDetails from './pages/FoodDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import TableReservation from './pages/TableReservation';
import MyBookings from './pages/MyBookings';
import MyOrders from './pages/MyOrders';
import Wishlist from './pages/Wishlist';
import Profile from './pages/Profile';
import ChangePassword from './pages/ChangePassword';
import Contact from './pages/Contact';
import CustomerSupport from './pages/CustomerSupport';
import CustomerLogin from './pages/CustomerLogin';
import CustomerRegister from './pages/CustomerRegister';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOtp from './pages/VerifyOtp';
import ResetPassword from './pages/ResetPassword';
import OrderConfirmation from './pages/OrderConfirmation';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AddFoodItem from './pages/AddFoodItem';
import StaffDashboard from './pages/StaffDashboard';
import KitchenDashboard from './pages/KitchenDashboard';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const hasToken = Boolean(localStorage.getItem('chilli_token'));
  if (loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Loading Chilli Express...</div>;
  if (!user || !hasToken) {
    const isAdminOnly = roles && roles.length === 1 && roles[0] === 'admin';
    return <Navigate to={isAdminOnly ? '/admin/login' : '/login'} replace />;
  }
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function GuestOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-zinc-500">Loading...</div>;
  if (user) {
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <CartProvider>
          <SocketProvider>
            <div className="min-h-screen flex flex-col bg-[#FFF8F0] dark:bg-[#1A110E] text-[#2D1B14] dark:text-[#FFF8F0] transition-colors duration-200">
              <Navbar />
              <main className="flex-1 pb-20 md:pb-0">
                <Routes>
                  {/* Guest-Only Auth Portals */}
                  <Route path="/login" element={<GuestOnlyRoute><CustomerLogin /></GuestOnlyRoute>} />
                  <Route path="/register" element={<GuestOnlyRoute><CustomerRegister /></GuestOnlyRoute>} />
                  <Route path="/forgot-password" element={<GuestOnlyRoute><ForgotPassword /></GuestOnlyRoute>} />
                  <Route path="/verify-otp" element={<GuestOnlyRoute><VerifyOtp /></GuestOnlyRoute>} />
                  <Route path="/reset-password" element={<GuestOnlyRoute><ResetPassword /></GuestOnlyRoute>} />
                  <Route path="/admin/login" element={<GuestOnlyRoute><AdminLogin /></GuestOnlyRoute>} />

                  {/* Strictly Protected Customer Routes */}
                  <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
                  <Route path="/about" element={<ProtectedRoute><About /></ProtectedRoute>} />
                  <Route path="/veg-menu" element={<ProtectedRoute><DietaryMenuPage mode="veg" /></ProtectedRoute>} />
                  <Route path="/non-veg-menu" element={<ProtectedRoute><DietaryMenuPage mode="non-veg" /></ProtectedRoute>} />
                  <Route path="/todays-menu" element={<ProtectedRoute><TodaysMenu /></ProtectedRoute>} />
                  <Route path="/menu" element={<ProtectedRoute><FoodMenu /></ProtectedRoute>} />
                  <Route path="/food/:id" element={<ProtectedRoute><FoodDetails /></ProtectedRoute>} />
                  <Route path="/cart" element={<ProtectedRoute><Cart /></ProtectedRoute>} />
                  <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
                  <Route path="/order-confirmation/:id" element={<ProtectedRoute><OrderConfirmation /></ProtectedRoute>} />
                  <Route path="/reserve" element={<ProtectedRoute><TableReservation /></ProtectedRoute>} />
                  <Route path="/my-bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
                  <Route path="/my-orders" element={<ProtectedRoute><MyOrders /></ProtectedRoute>} />
                  <Route path="/wishlist" element={<ProtectedRoute><Wishlist /></ProtectedRoute>} />
                  <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                  <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
                  <Route path="/contact" element={<ProtectedRoute><Contact /></ProtectedRoute>} />
                  <Route path="/support" element={<ProtectedRoute><CustomerSupport /></ProtectedRoute>} />

                  {/* Role-Protected Dashboards */}
                  <Route path="/admin" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
                  <Route path="/admin/add-food" element={<ProtectedRoute roles={['admin']}><AddFoodItem /></ProtectedRoute>} />
                  <Route path="/staff" element={<ProtectedRoute roles={['staff', 'admin']}><StaffDashboard /></ProtectedRoute>} />
                  <Route path="/kitchen" element={<ProtectedRoute roles={['kitchen', 'admin']}><KitchenDashboard /></ProtectedRoute>} />

                  {/* Catch-all redirects to login or home */}
                  <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
              </main>
              <Footer />
              <MobileStickyCartBar />
              <ChatbotWidget />
            </div>
          </SocketProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
