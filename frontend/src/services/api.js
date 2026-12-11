import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

async function compressImageFileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ imageData: String(reader.result || ''), imageMimeType: file.type });
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ imageData: String(reader.result || ''), imageMimeType: file.type });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputMime, 0.82);
        resolve({ imageData: dataUrl, imageMimeType: outputMime });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function normalizeRequestData(data) {
  if (!(data instanceof FormData)) {
    return data;
  }

  const payload = {};
  for (const [key, value] of data.entries()) {
    if (key === 'image' && value instanceof File) {
      const encoded = await compressImageFileToBase64(value);
      payload.imageData = encoded.imageData;
      payload.imageMimeType = encoded.imageMimeType;
    } else {
      payload[key] = value;
    }
  }
  return payload;
}

api.interceptors.request.use(
  async (config) => {
    const token = localStorage.getItem('slf_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (config.data instanceof FormData) {
      config.data = await normalizeRequestData(config.data);
      config.headers['Content-Type'] = 'application/json';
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
  if (
    imagePath.startsWith('http://') ||
    imagePath.startsWith('https://') ||
    imagePath.startsWith('data:')
  ) {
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
