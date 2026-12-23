import axios from 'axios';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

const API = axios.create({
  baseURL: `${API_BASE}/api`,
});

API.interceptors.request.use((req) => {
  const token = localStorage.getItem('unikrew_token');
  if (token) {
    req.headers.Authorization = `Bearer ${token}`;
  }
  return req;
});

API.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || '';
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/verify-otp') ||
      url.includes('/auth/resend-otp');

    if (status === 401 && !isAuthRoute) {
      localStorage.removeItem('unikrew_token');
      localStorage.removeItem('unikrew_user');
      window.dispatchEvent(new CustomEvent('unikrew:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export default API;
