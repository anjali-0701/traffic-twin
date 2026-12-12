import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AuthAPI } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('tt_token');
    if (!token) { setLoading(false); return; }
    AuthAPI.me()
      .then((d) => setUser(d.user))
      .catch(() => localStorage.removeItem('tt_token'))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user } = await AuthAPI.login({ email, password });
    localStorage.setItem('tt_token', token);
    setUser(user);
    return user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { token, user } = await AuthAPI.register({ name, email, password });
    localStorage.setItem('tt_token', token);
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('tt_token');
    setUser(null);
  }, []);

  const updateSettings = useCallback(async (settings) => {
    const { user } = await AuthAPI.updateSettings(settings);
    setUser(user);
    return user;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateSettings }}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
