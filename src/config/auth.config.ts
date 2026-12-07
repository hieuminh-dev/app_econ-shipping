import AsyncStorage from '@react-native-async-storage/async-storage';

export const AUTH_TOKEN_KEY = 'userToken';
const LEGACY_AUTH_TOKEN_KEY = '@auth_token';

export const getAuthToken = async (): Promise<string | null> => {
  try {
    let token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      token = await AsyncStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
      if (token) {
        await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
      }
    }
    console.log('Token lấy được:', token ? 'Có token' : 'Không có token');
    return token;
  } catch (error) {
    console.error('Lỗi khi lấy token:', error);
    throw new Error('Không thể đọc phiên đăng nhập');
  }
};

export const setAuthToken = async (token: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    console.log('Token đã lưu thành công');
  } catch (error) {
    console.error('Lỗi khi lưu token:', error);
    throw new Error('Không thể lưu token vào AsyncStorage');
  }
};

export const removeAuthToken = async (): Promise<void> => {
  try {
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, LEGACY_AUTH_TOKEN_KEY]);
    console.log('Token đã được xóa');
  } catch (error) {
    console.error('Lỗi khi xóa token:', error);
    throw new Error('Không thể xóa phiên đăng nhập');
  }
};

export const checkAsyncStorage = async (): Promise<void> => {
  try {
    const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    console.log('Token hiện tại trong AsyncStorage:', token ? 'Có token' : 'Không có token');
    const allKeys = await AsyncStorage.getAllKeys();
    console.log('Tất cả key trong AsyncStorage:', allKeys);
  } catch (error) {
    console.error('Lỗi kiểm tra AsyncStorage:', error);
  }
};