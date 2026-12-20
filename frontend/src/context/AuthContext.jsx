import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

// Holds the logged-in user and exposes login/register/logout to every component.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('hrms_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(!!localStorage.getItem('hrms_token'));

  const saveSession = ({ token, user: u }) => {
    localStorage.setItem('hrms_token', token);
    localStorage.setItem('hrms_user', JSON.stringify(u));
    setUser(u);
  };

  const logout = () => {
    localStorage.removeItem('hrms_token');
    localStorage.removeItem('hrms_user');
    setUser(null);
  };

  // On page load, confirm the saved token is still valid and refresh the user
  useEffect(() => {
    if (!localStorage.getItem('hrms_token')) return;
    api
      .get('/auth/me')
      .then(({ data }) => {
        localStorage.setItem('hrms_user', JSON.stringify(data.user));
        setUser(data.user);
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    saveSession(data);
    return data.user;
  };

  const register = async (form) => {
    const { data } = await api.post('/auth/register', form);
    saveSession(data);
    return data.user;
  };

  // Helper: hasRole('admin', 'manager')
  const hasRole = (...roles) => !!user && roles.includes(user.role);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
