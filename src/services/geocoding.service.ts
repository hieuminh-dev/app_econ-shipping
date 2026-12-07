import axios from 'axios';

import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

export interface GeoLocation {
  lat: number;
  long: number;
}

export interface GeocodingResult extends GeoLocation {
  address: string;
  city: string;
  country: string;
  postalCode: string;
}

const requestGeocoding = async (path: string, params: Record<string, string | number>) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để sử dụng bản đồ');
    }

    const response = await axios.get<GeocodingResult>(`${API_BASE_URL}/shipper/map/${path}`, {
      params,
      headers: { Authorization: `Bearer ${token}` },
      timeout: 20000,
    });
    return response.data;
  } catch (error) {
    if (axios.isAxiosError<{ error?: string }>(error)) {
      throw new Error(error.response?.data?.error || 'Không thể tìm địa chỉ. Kiểm tra kết nối và thử lại.');
    }
    throw error instanceof Error ? error : new Error('Không thể tìm địa chỉ');
  }
};

export const reverseGeoCode = ({ lat, long }: GeoLocation) =>
  requestGeocoding('reverse-geocode', { lat, long });

export const forwardGeoCode = (address: string): Promise<GeocodingResult> =>
  requestGeocoding('geocode', { address });