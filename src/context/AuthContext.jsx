import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMeRequest, loginRequest } from '../api/auth.api';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(() => {
    const hasToken = Boolean(localStorage.getItem(TOKEN_STORAGE_KEY));
    const hasUser = Boolean(localStorage.getItem(USER_STORAGE_KEY));
    return hasToken && !hasUser;
  });

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const hydrateSession = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setIsLoading(false);
      return;
    }
    try {
      const profile = await getMeRequest();
      setUser(profile);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    } catch (err) {
      if (err?.response?.status === 401) {
        clearSession();
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener('cmms:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cmms:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const response = await loginRequest(email, password);
    localStorage.setItem(TOKEN_STORAGE_KEY, response.access_token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(response.usuario));
    setToken(response.access_token);
    setUser(response.usuario);
    return response.usuario;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const hasRole = useCallback(
    (allowedRoles) => {
      if (!user) return false;
      if (!allowedRoles || allowedRoles.length === 0) return true;
      return allowedRoles.includes(user.rol);
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
      refreshProfile: hydrateSession,
      hasRole,
    }),
    [user, token, isLoading, login, logout, hydrateSession, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return ctx;
}
