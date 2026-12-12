import axios from 'axios';

const TOKEN_KEY = 'apptrack_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api`,
  timeout: 10000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Let the app know when the session has expired so it can log out.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear();
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(err);
  }
);

/** Turns an axios error into a message and optional per-field errors for forms. */
export function parseError(err) {
  if (!err.response) return { message: 'Cannot reach the server. Is the API running?', fields: {} };
  const { message = 'Something went wrong', details = [] } = err.response.data || {};
  const fields = Object.fromEntries(details.map((d) => [d.field, d.message]));
  return { message, fields };
}

export default api;
