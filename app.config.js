module.exports = ({ config }) => ({
  ...config,
  plugins: [...new Set([...(config.plugins || []), 'expo-status-bar'])],
  extra: {
    ...config.extra,
    apiUrl: process.env.EXPO_PUBLIC_API_URL?.trim() ||
      process.env.API_URL_API?.trim() ||
      config.extra?.apiUrl,
  },
});
