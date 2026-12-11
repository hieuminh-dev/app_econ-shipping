import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { jwtDecode } from 'jwt-decode';
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

type NotificationRole = 'customer' | 'shipper' | 'admin';
interface TokenClaims {
  role?: NotificationRole;
  email?: string;
}
interface StoredPushRegistration {
  token: string;
  role: NotificationRole;
  email: string;
}

const REGISTRATION_CACHE_KEY = 'registeredExpoPushToken';
const PUSH_TOKEN_ENDPOINTS: Record<NotificationRole, string> = {
  customer: '/customer/push-token',
  shipper: '/shipper/push-token',
  admin: '/admin/push-token'
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

const getProjectId = () =>
  Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;

const getRegisteredTokenCache = async (): Promise<StoredPushRegistration | null> => {
  const cachedValue = await AsyncStorage.getItem(REGISTRATION_CACHE_KEY);
  if (!cachedValue) return null;

  try {
    const parsed = JSON.parse(cachedValue) as StoredPushRegistration;
    return parsed.token && parsed.role && parsed.email ? parsed : null;
  } catch (error) {
    console.error('Unable to read cached push registration:', error);
    await AsyncStorage.removeItem(REGISTRATION_CACHE_KEY);
    return null;
  }
};

export const registerForPushNotifications = async (role: NotificationRole): Promise<string | null> => {
  if (Platform.OS === 'web') return null;

  const authToken = await getAuthToken();
  if (!authToken) return null;
  const claims = jwtDecode<TokenClaims>(authToken);
  if (claims.role !== role || !claims.email) {
    throw new Error('Phiên đăng nhập không khớp với vai trò nhận thông báo');
  }

  const projectId = getProjectId();
  if (!projectId) {
    throw new Error('Thiếu Expo projectId để đăng ký thông báo đẩy');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Thông báo đơn hàng',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1768A5'
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (permission.status !== 'granted') return null;

  const expoToken = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const cached = await getRegisteredTokenCache();
  if (
    cached?.token === expoToken &&
    cached.role === role &&
    cached.email.toLowerCase() === claims.email.toLowerCase()
  ) {
    return expoToken;
  }

  await axios.put(
    `${API_BASE_URL}${PUSH_TOKEN_ENDPOINTS[role]}`,
    { token: expoToken, platform: Platform.OS },
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  await AsyncStorage.setItem(
    REGISTRATION_CACHE_KEY,
    JSON.stringify({ token: expoToken, role, email: claims.email })
  );
  return expoToken;
};

export const unregisterPushNotifications = async (): Promise<void> => {
  if (Platform.OS === 'web') return;

  const cached = await getRegisteredTokenCache();
  if (!cached) return;
  const authToken = await getAuthToken();
  if (!authToken) return;

  const claims = jwtDecode<TokenClaims>(authToken);
  if (
    claims.role !== cached.role ||
    claims.email?.toLowerCase() !== cached.email.toLowerCase()
  ) {
    return;
  }

  await axios.delete(`${API_BASE_URL}${PUSH_TOKEN_ENDPOINTS[cached.role]}`, {
    data: { token: cached.token },
    headers: { Authorization: `Bearer ${authToken}` }
  });
  await AsyncStorage.removeItem(REGISTRATION_CACHE_KEY);
};
