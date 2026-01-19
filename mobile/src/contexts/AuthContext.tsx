import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api } from '../services/api.service';

const TOKEN_KEY = 'auth_token';

interface User {
  id: string;
  spotifyId: string;
  displayName: string | null;
  email: string | null;
  avatarUrl: string | null;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setToken = useCallback(async (t: string | null) => {
    setTokenState(t);
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  }, []);

  const refreshUser = useCallback(async () => {
    const t = token ?? (await SecureStore.getItemAsync(TOKEN_KEY));
    if (!t) return;
    try {
      api.defaults.headers.common['Authorization'] = `Bearer ${t}`;
      const { data } = await api.get('/auth/me');
      setUser(data);
    } catch {
      await setToken(null);
      setUser(null);
    }
  }, [token, setToken]);

  const login = useCallback(async (t: string) => {
    await setToken(t);
    api.defaults.headers.common['Authorization'] = `Bearer ${t}`;
    await refreshUser();
  }, [setToken, refreshUser]);

  const logout = useCallback(async () => {
    await setToken(null);
    setTokenState(null);
    setUser(null);
    delete api.defaults.headers.common['Authorization'];
  }, [setToken]);

  useEffect(() => {
    (async () => {
      const t = await SecureStore.getItemAsync(TOKEN_KEY);
      if (t) {
        setTokenState(t);
        api.defaults.headers.common['Authorization'] = `Bearer ${t}`;
        try {
          const { data } = await api.get('/auth/me');
          setUser(data);
        } catch {
          await SecureStore.deleteItemAsync(TOKEN_KEY);
          setTokenState(null);
        }
      }
      setIsLoading(false);
    })();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
