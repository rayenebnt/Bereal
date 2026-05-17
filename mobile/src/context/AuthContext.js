import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, setSession, clearSession, getStoredUser, getToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        const stored = await getStoredUser();
        if (token && stored) {
          setUser(stored);
          try {
            const { user: fresh } = await api.me();
            setUser(fresh);
          } catch {
            await clearSession();
            setUser(null);
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function login(email, password) {
    const { user: u, token } = await api.login({ email, password });
    await setSession(token, u);
    setUser(u);
    return u;
  }

  async function register(payload) {
    const { user: u, token } = await api.register(payload);
    await setSession(token, u);
    setUser(u);
    return u;
  }

  async function logout() {
    await clearSession();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
