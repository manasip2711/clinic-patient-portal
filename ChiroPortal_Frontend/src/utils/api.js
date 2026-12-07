// src/utils/api.js
// One place for every call to the C# API. Vite forwards /api to http://127.0.0.1:5223
// (see vite.config.js), so the backend must be running: dotnet run

// Where the C# API is. Empty (local development) = the same site, "/api", forwarded by vite.config.js.
// When hosted on another address, set VITE_API_URL in .env.production, e.g. https://your-api.example.com
export const API_ROOT = `${(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')}/api`;
const BASE = API_ROOT;

export const TOKEN_KEY = 'space_chiro_token';
export const USER_KEY = 'space_chiro_user';

// JWT token, saved by AuthContext on login
const authHeaders = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Reads the API's { message } (or validation { title }) so pages can show a useful error
export const readApiErrorMessage = async (response) => {
  const text = (await response.text())?.trim() ?? '';
  if (!text) return `Request failed (${response.status})`;
  try {
    const data = JSON.parse(text);
    if (typeof data?.message === 'string' && data.message) return data.message;
    const detail = Object.values(data?.errors ?? {}).flat().find(value => typeof value === 'string' && value);
    if (detail) return detail;
    if (typeof data?.title === 'string' && data.title) return data.title;
  } catch { /* not JSON */ }
  return `Request failed (${response.status})`;
};

const _fetch = async (url, opts = {}) => {
  const response = await fetch(`${BASE}${url}`, { ...opts, headers: { ...authHeaders(), ...opts.headers } });

  // Let the single-page guard reveal sign-in without reloading the page.
  if (response.status === 401 && localStorage.getItem(TOKEN_KEY) && !url.startsWith('/auth/login')) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event('space-chiro:unauthorized'));
  }

  if (!response.ok) {
    const error = new Error(await readApiErrorMessage(response));
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
};

const get = (url) => _fetch(url);
const post = (url, body) => _fetch(url, { method: 'POST', body: JSON.stringify(body) });
const put = (url, body) => _fetch(url, { method: 'PUT', body: JSON.stringify(body) });

// ── AUTH ────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (email, password) => post('/auth/login', { email, password }),
  me: () => get('/auth/me'),
  // "Forgot your password?": e-mails a reset link; then the link's page saves the new password
  forgotPassword: (email) => post('/auth/forgot-password', { email }),
  resetPassword: (token, newPassword) => post('/auth/reset-password', { token, newPassword }),
};

// ── PUBLIC CLINIC DATA ──────────────────────────────────────────────────────
export const clinicApi = {
  getServices: (category) => get(`/services${category ? `?category=${encodeURIComponent(category)}` : ''}`),
  getHours: () => get('/hours'),
  getInsurancePlans: () => get('/insurance-plans'),
};

// ── APPOINTMENTS ────────────────────────────────────────────────────────────
export const appointmentsApi = {
  // Slots are public; booking creation requires the existing JWT.
  getSlots: (date) => get(`/appointments/slots?date=${date}`),
  create: (body) => post('/appointments', body),
  // staff only (needs login)
  getAll: (status) => get(`/appointments${status ? `?status=${status}` : ''}`),
  updateStatus: (id, status) => put(`/appointments/${id}/status`, { status }),
};
