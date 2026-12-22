import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5055/api/v1').replace(/\/$/, '');

export const TOKEN_KEY = 'b2b_access_token';
export const SESSION_EXPIRED = 'b2b:session-expired';

export const api = axios.create({ baseURL, timeout: 30000, headers: { Accept: 'application/json' } });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Only requests that carried a token can lose a session; a wrong password is also a 401.
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    return Promise.reject(error);
  },
);

export function unwrap(response) {
  return response.data.data;
}

export function getErrorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request) return 'The server cannot be reached. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

export function getFieldErrors(error) {
  return error?.response?.data?.errors || {};
}

/** Documents are private, so they are fetched with the login token instead of a plain link. */
export async function downloadFile(path, fileName) {
  const response = await api.get(path, { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
