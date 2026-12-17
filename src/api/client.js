import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 15000,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

let accessToken = null;
let refreshingPromise = null;
let impersonatingMode = false;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function setImpersonatingMode(value) {
  impersonatingMode = Boolean(value);
}

function expireSession() {
  setAccessToken(null);
  localStorage.removeItem('assetrak_had_session');
  window.dispatchEvent(new CustomEvent('auth:expired'));
}

client.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const url = original?.url || '';

    if (status === 401 && original && !original._retry && !url.includes('/auth/login') && !url.includes('/auth/refresh')) {
      original._retry = true;
      if (impersonatingMode) {
        expireSession();
        return Promise.reject(error);
      }
      try {
        if (!refreshingPromise) {
          refreshingPromise = client.post('/auth/refresh').finally(() => {
            refreshingPromise = null;
          });
        }
        const { data } = await refreshingPromise;
        setAccessToken(data.accessToken);
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return client(original).catch((retryError) => {
          if (retryError.response?.status === 401) expireSession();
          return Promise.reject(retryError);
        });
      } catch (refreshError) {
        expireSession();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default client;
