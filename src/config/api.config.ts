import Constants from 'expo-constants';

const configuredApiOrigin = process.env.EXPO_PUBLIC_API_URL?.trim();
const extraApiOrigin = Constants.expoConfig?.extra?.apiUrl;
const legacyApiOrigin = typeof extraApiOrigin === 'string' ? extraApiOrigin.trim() : undefined;

export const API_ORIGIN = (
  configuredApiOrigin || legacyApiOrigin || 'https://ghtk-backend.onrender.com'
).replace(/\/+$/, '').replace(/\/api$/i, '');

export const API_BASE_URL = `${API_ORIGIN}/api`;

export const getBackendImageUrl = (photoUrl: string): string => {
  if (/^https?:\/\//i.test(photoUrl)) {
    return photoUrl;
  }

  const relativePath = photoUrl.replace(/^\/+/, '');
  const imagePath = relativePath.startsWith('data/img/')
    ? relativePath
    : `data/img/${relativePath}`;

  return `${API_ORIGIN}/${imagePath}`;
};
