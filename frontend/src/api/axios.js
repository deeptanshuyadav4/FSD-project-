import axios from 'axios';

// One shared Axios instance for every API call.
// In development VITE_API_URL is empty and Vite proxies "/api" to the backend.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

// Attach the JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('hrms_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the token expired or is invalid, log the user out
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/')) {
      localStorage.removeItem('hrms_token');
      localStorage.removeItem('hrms_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Turns any Axios error into a readable message for toasts
export const errorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'Something went wrong';

export default api;
