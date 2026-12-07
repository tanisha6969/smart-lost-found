import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('slf_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/register') {
        localStorage.removeItem('slf_token');
        localStorage.removeItem('slf_user');
      }
    }
    return Promise.reject(error);
  }
);

export const ITEM_CATEGORIES = [
  'ID Card / Documents',
  'Electronics',
  'Wallet / Purse',
  'Keys',
  'Bag / Backpack',
  'Watch / Jewelry',
  'Books / Stationery',
  'Clothing / Accessories',
  'Other',
];

export const getImageUrl = (imagePath) => {
  if (!imagePath) return '';
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
};

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.response?.data?.errors?.length) {
    return err.response.data.errors.map((e) => e.msg || e.message).join(', ');
  }
  if (err?.message) return err.message;
  return fallback;
};

export default api;
