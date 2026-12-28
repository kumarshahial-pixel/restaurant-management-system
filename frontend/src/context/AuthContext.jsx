import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('chilli_dark') === 'true');
  const [lang, setLang] = useState(() => localStorage.getItem('chilli_lang') || 'en');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('chilli_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('chilli_lang', lang);
  }, [lang]);

  const fetchMe = async () => {
    const token = localStorage.getItem('chilli_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      localStorage.removeItem('chilli_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  useEffect(() => {
    const syncAuth = () => {
      if (!localStorage.getItem('chilli_token')) {
        setUser(null);
      }
    };
    const handlePageShow = (event) => {
      if (event.persisted && !localStorage.getItem('chilli_token')) {
        setUser(null);
      }
    };
    window.addEventListener('storage', syncAuth);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('storage', syncAuth);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  const login = async (identifier, password, expectedRole) => {
    const { data } = await api.post('/auth/login', { identifier, password, expectedRole });
    localStorage.setItem('chilli_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('chilli_token', data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('chilli_token');
    sessionStorage.clear();
    delete api.defaults.headers.common.Authorization;
    setUser(null);
  };

  const toggleWishlist = async (foodId) => {
    if (!user) return false;
    const { data } = await api.post(`/auth/wishlist/${foodId}`);
    setUser((prev) => ({ ...prev, wishlist: data.wishlist }));
    return true;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        login,
        register,
        logout,
        fetchMe,
        toggleWishlist,
        darkMode,
        setDarkMode,
        lang,
        setLang,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
