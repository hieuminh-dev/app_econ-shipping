import axios from 'axios';
import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

const API_URL = API_BASE_URL;

// Interface cho thông tin Customer
export interface CustomerInfo {
  username: string;
  pendingOrders: number;
  completedOrders: number;
  totalOrders: number;
}

// Interface cho thông tin Shipper
export interface ShipperInfo {
  username: string;
  deliveringOrders: number;
  completedOrders: number;
  totalOrders: number;
}

export interface AccountProfile {
  userName: string;
  email: string;
  phone: string;
  address: string;
  role: 'customer' | 'shipper';
  status?: string;
}

export interface AccountProfileInput {
  userName: string;
  phone: string;
  address: string;
}

const requestProfile = async (
  role: AccountProfile['role'],
  method: 'get' | 'put',
  profile?: AccountProfileInput
): Promise<AccountProfile> => {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập để quản lý thông tin tài khoản');
  }

  try {
    const response = await axios({
      method,
      url: `${API_URL}/user/${role}/profile`,
      headers: { Authorization: `Bearer ${token}` },
      data: profile,
    });
    return response.data.profile;
  } catch (error: unknown) {
    const message = axios.isAxiosError(error)
      ? error.response?.data?.error || error.message
      : error instanceof Error
        ? error.message
        : 'Không thể cập nhật thông tin tài khoản';
    throw new Error(message);
  }
};

export const getAccountProfile = (role: AccountProfile['role']) =>
  requestProfile(role, 'get');

export const updateAccountProfile = (
  role: AccountProfile['role'],
  profile: AccountProfileInput
) => requestProfile(role, 'put', profile);

// Lấy thông tin Customer
export const getCustomerInfo = async (): Promise<CustomerInfo> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem thông tin');
    }

    const response = await axios.get(`${API_URL}/user/customer/info`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    console.log('✅ Get Customer Info Success:', {
      status: response.status,
      data: response.data
    });

    return response.data;
  } catch (error: any) {
    console.error(
      '❌ Error fetching customer info:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy thông tin khách hàng');
  }
};

// Lấy thông tin Shipper
export const getShipperInfo = async (): Promise<ShipperInfo> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem thông tin');
    }

    const response = await axios.get(`${API_URL}/user/shipper/info`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    console.log('✅ Get Shipper Info Success:', {
      status: response.status,
      data: response.data
    });

    return response.data;
  } catch (error: any) {
    console.error(
      '❌ Error fetching shipper info:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy thông tin shipper');
  }
}; 