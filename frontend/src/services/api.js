import { dispatchLocalRequest, resetDemoDb } from './localStore';

const api = {
  get: (url, config) => dispatchLocalRequest('GET', url, null, config),
  post: (url, data, config) => dispatchLocalRequest('POST', url, data, config),
  put: (url, data, config) => dispatchLocalRequest('PUT', url, data, config),
  delete: (url, config) => dispatchLocalRequest('DELETE', url, null, config),
};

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

export { resetDemoDb };
export default api;
