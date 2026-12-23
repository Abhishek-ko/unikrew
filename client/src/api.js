import axios from 'axios';

function normalizeBaseUrl(raw, fallback) {
  let val = String(raw || '').trim();
  const mdMatch = val.match(/\((https?:\/\/[^)\s]+)\)/);
  if (mdMatch) val = mdMatch[1];
  val = val.replace(/^['"`\[\s]+|['"`\]\s]+$/g, '').replace(/\/$/, '');
  return /^https?:\/\//i.test(val) ? val : fallback;
}

export const API_BASE = normalizeBaseUrl(import.meta.env.VITE_API_URL, 'http://localhost:5000');

const API = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 60000,
});

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === 'ECONNABORTED') {
    return 'Server took too long to respond. If it is hosted on Render, wait a few seconds and try again.';
  }
  if (!err?.response) {
    return 'Cannot reach the server right now. Check your connection, wait ~30s if Render is waking up, or verify CORS / VITE_API_URL.';
  }
  return fallback;
}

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
      url.includes('/auth/resend-otp') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');

    if (status === 401 && !isAuthRoute) {
      localStorage.removeItem('unikrew_token');
      localStorage.removeItem('unikrew_user');
      window.dispatchEvent(new CustomEvent('unikrew:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export default API;
