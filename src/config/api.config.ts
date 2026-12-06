const configuredApiOrigin = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_ORIGIN = (
  configuredApiOrigin || 'https://ghtk-backend.onrender.com'
).replace(/\/+$/, '');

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
