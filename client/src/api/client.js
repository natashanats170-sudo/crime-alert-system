import axios from 'axios';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

// Staff pages send their login token. Public pages have none, so reporters send nothing identifying.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If a staff token expires, send the user back to the login page.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;