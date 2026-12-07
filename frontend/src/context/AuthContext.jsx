import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('slf_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('slf_token')));
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    const token = localStorage.getItem('slf_token');
    if (!token) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications');
      const items = data?.data?.notifications || [];
      setUnreadNotifications(items.filter((n) => !n.isRead).length);
    } catch {
      // ignore background notification poll errors
    }
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    const token = localStorage.getItem('slf_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      const fetchedUser = data?.data?.user || data?.user;
      if (fetchedUser) {
        setUser(fetchedUser);
        localStorage.setItem('slf_user', JSON.stringify(fetchedUser));
        await refreshUnreadCount();
      } else {
        localStorage.removeItem('slf_token');
        localStorage.removeItem('slf_user');
        setUser(null);
      }
    } catch {
      localStorage.removeItem('slf_token');
      localStorage.removeItem('slf_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    const { token, user: loggedInUser } = data.data;
    localStorage.setItem('slf_token', token);
    localStorage.setItem('slf_user', JSON.stringify(loggedInUser));
    setUser(loggedInUser);
    await refreshUnreadCount();
    return loggedInUser;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    const { token, user: newUser } = data.data;
    localStorage.setItem('slf_token', token);
    localStorage.setItem('slf_user', JSON.stringify(newUser));
    setUser(newUser);
    await refreshUnreadCount();
    return newUser;
  };

  const logout = () => {
    localStorage.removeItem('slf_token');
    localStorage.removeItem('slf_user');
    setUser(null);
    setUnreadNotifications(0);
  };

  const updateUserState = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('slf_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        unreadNotifications,
        refreshUnreadCount,
        fetchCurrentUser,
        login,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
