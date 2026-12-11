import axios from 'axios';
import { getAuthToken } from '../config/auth.config';
import { API_BASE_URL } from '../config/api.config';

export interface CustomerGeoLocation {
  lat: number;
  long: number;
}

export interface CustomerAddressResult extends CustomerGeoLocation {
  address: string;
  city: string;
  country: string;
  postalCode: string;
}

const requestCustomerLocation = async (
  action: 'geocode' | 'reverse-geocode',
  params: Record<string, string | number>
): Promise<CustomerAddressResult> => {
  const token = await getAuthToken();
  if (!token) throw new Error('Vui lòng đăng nhập để chọn địa chỉ');

  try {
    const response = await axios.get<CustomerAddressResult>(
      `${API_BASE_URL}/customer/location/${action}`,
      {
        params,
        headers: { Authorization: `Bearer ${token}` },
        timeout: 20000,
      }
    );
    return response.data;
  } catch (error: unknown) {
    if (axios.isAxiosError<{ error?: string }>(error)) {
      throw new Error(error.response?.data?.error || 'Không thể tìm địa chỉ. Kiểm tra mạng và thử lại.');
    }
    throw error instanceof Error ? error : new Error('Không thể tìm địa chỉ');
  }
};

export const searchCustomerAddress = (address: string) =>
  requestCustomerLocation('geocode', { address });

export const reverseGeocodeCustomerLocation = ({ lat, long }: CustomerGeoLocation) =>
  requestCustomerLocation('reverse-geocode', { lat, long });
