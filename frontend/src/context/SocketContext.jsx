import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);

  const addToast = (title, message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  useEffect(() => {
    const url =
      import.meta.env.VITE_SOCKET_URL ||
      (import.meta.env.PROD
        ? 'https://restaurant-management-backend-two.vercel.app'
        : 'http://localhost:5000');

    // Vercel serverless functions do not support persistent Socket.IO connections
    if (!url || /\.vercel\.app(\/|$)/i.test(url)) {
      setSocket(null);
      return;
    }

    const token = localStorage.getItem('chilli_token');
    const s = io(url, {
      transports: ['websocket', 'polling'],
      auth: { token },
    });
    setSocket(s);

    s.on('menu:published', (data) => {
      addToast("Today's Menu Updated!", data.message || 'Published Successfully', 'success');
    });

    s.on('order:updated', (order) => {
      addToast(`Order ${order.orderNumber}`, `Status updated to ${order.status}`, 'info');
    });

    return () => s.disconnect();
  }, [user?._id]);

  useEffect(() => {
    if (socket && user?.role) {
      socket.emit('join:role', user.role);
    }
  }, [socket, user]);

  return (
    <SocketContext.Provider value={{ socket, addToast }}>
      {children}
      {/* Live Toast Container */}
      <div className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-xl backdrop-blur-md transition-all ${
              t.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-50'
                : t.type === 'error'
                ? 'bg-red-950/90 border-red-500/40 text-red-50'
                : 'bg-zinc-900/95 border-orange-500/40 text-white'
            }`}
          >
            <p className="text-sm font-bold">{t.title}</p>
            <p className="text-xs opacity-90 mt-0.5">{t.message}</p>
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
