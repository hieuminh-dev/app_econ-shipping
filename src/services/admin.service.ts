import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api.config';

const API_URL = `${API_BASE_URL}/admin`;

const getApiErrorDetails = (error: unknown) => {
  if (!axios.isAxiosError<{ error?: unknown; requestId?: unknown }>(error)) {
    return {
      message: error instanceof Error ? error.message : undefined,
      requestId: undefined
    };
  }
  const responseError = error.response?.data?.error;
  const requestId = error.response?.data?.requestId;
  return {
    message: typeof responseError === 'string' ? responseError : error.message,
    requestId: typeof requestId === 'string' ? requestId : undefined
  };
};

// Interface cho order
export interface Order {
  orderId: number | string;
  orderName: string;
  username: string;
  price: number;
  status: string;
  packagePhotos: string[];
  sender: {
    name: string;
    phone: string;
    address: string;
  };
  recipient: {
    name: string;
    phone: string;
    address: string;
  };
  shipperId?: number | string;
  shipperName?: string;
  shipperPhone?: string;
  deliveryProof?: {
    type?: string;
    photoUrl?: string;
    capturedAt?: string;
    otpVerifiedAt?: string;
    shipperId?: number | string;
    location?: {
      latitude: number;
      longitude: number;
      distanceFromRecipientMeters?: number;
    };
  };
}

// Interface cho user
export interface User {
  idUser: number;
  userName: string;
  email: string;
  phone?: string;
  address?: string;
  role: string;
  status: string;
  createdAt: string;
  firebaseUid: string;
}

// Dashboard Statistics API
export interface DashboardStats {
  totalUsers: number;
  pendingOrders: number;
}

export interface SlaDashboard {
  slaHours: number;
  generatedAt: string;
  metrics: {
    totalOrders: number;
    eligibleOrders: number;
    deliveredOrders: number;
    deliverySuccessRatePercent: number | null;
    measurableDeliveredOrders: number;
    deliveredOnTime: number;
    deliveredLate: number;
    onTimeRatePercent: number | null;
    overdueOpenOrders: number;
    atRiskOpenOrders: number;
  };
  hotspots: Array<{
    area: string;
    openOrders: number;
    overdueOrders: number;
    atRiskOrders: number;
    riskRatePercent: number;
  }>;
  busiestAreas: Array<{
    area: string;
    openOrders: number;
    overdueOrders: number;
    atRiskOrders: number;
    riskRatePercent: number;
  }>;
  atRiskOrders: Array<{
    orderId: string;
    status: string;
    deliveryArea: string;
    expectedDeliveryAt: string | null;
    riskLevel: string;
    riskReason: string | null;
    hoursRemaining: number | null;
    elapsedSlaPercent: number | null;
    riskFactors: string[];
    statusAgeHours: number | null;
    canEstimateRoute: boolean;
    shipperLocationUpdatedAt: string | number | null;
  }>;
}

export interface AdminCopilotEvidence {
  label: string;
  value: string;
  referenceIds: string[];
}

export interface AdminCopilotResponse {
  answer: string;
  requestId: string;
  intent?: string;
  generatedAt?: string;
  ordersAnalyzed?: number;
  source?: 'verified_order_metrics' | 'gemini_summary';
  evidence?: AdminCopilotEvidence[];
}

export interface AdminRouteEstimate {
  routes: Array<{
    estimatedArrival: string;
    durationSeconds: number;
    distanceMeters: number;
    recommended: boolean;
  }>;
}

// User Management APIs
export const getAllUsers = async () => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.get(`${API_URL}/users`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Get All Users Success:', {
      status: response.status,
      count: response.data.users?.length || 0
    });
    
    const users = (response.data.users || []).map((user: User) => ({
      ...user,
      role: user.role || 'customer'
    }));
    
    return users;
  } catch (error: any) {
    console.error('❌ Error getting users:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to get users');
  }
};

export const updateUserRole = async (email: string, newRole: string) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.put(`${API_URL}/user/role`, {
      email,
      newRole
    }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Update User Role Success:', {
      status: response.status,
      email,
      newRole
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error updating user role:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to update user role');
  }
};

export const deleteUser = async (email: string) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.delete(`${API_URL}/user`, {
      data: { email },
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Delete User Success:', {
      status: response.status,
      email
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error deleting user:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to delete user');
  }
};

// Order Management APIs
export const getAdminOrders = async (): Promise<Order[]> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.get(`${API_URL}/orders`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Get Admin Orders Success:', {
      status: response.status,
      count: response.data.orders?.length || 0
    });
    
    return response.data.orders || [];
  } catch (error: any) {
    console.error('❌ Error getting orders:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to get orders');
  }
};

export const getAdminSlaDashboard = async (): Promise<SlaDashboard> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('You are not logged in');

    const response = await axios.get(`${API_URL}/insights/sla`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data;
  } catch (error: unknown) {
    const details = getApiErrorDetails(error);
    throw new Error(details.message || 'Không thể tải thống kê SLA');
  }
};

export const getAdminOrderRouteEstimate = async (
  orderId: number | string
): Promise<AdminRouteEstimate> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('You are not logged in');

    const response = await axios.get(`${API_URL}/orders/${encodeURIComponent(orderId)}/estimate`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data;
  } catch (error: unknown) {
    const details = getApiErrorDetails(error);
    throw new Error(details.message || 'Không thể tính ETA tuyến đường');
  }
};

export const askAdminCopilot = async (question: string): Promise<AdminCopilotResponse> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) throw new Error('You are not logged in');

    const response = await axios.post(`${API_URL}/copilot/query`, { question }, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return response.data;
  } catch (error: unknown) {
    const details = getApiErrorDetails(error);
    const message = details.message || 'Admin Copilot chưa thể trả lời.';
    throw new Error(details.requestId ? `${message} (Mã hỗ trợ: ${details.requestId})` : message);
  }
};

export const updateOrderStatus = async (orderId: number | string, status: string) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.put(`${API_URL}/order/${orderId}/status`, {
      status
    }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Update Order Status Success:', {
      status: response.status,
      orderId,
      newStatus: status
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error updating order status:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to update order status');
  }
};

export const assignShipper = async (orderId: number | string, shipperId: number) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.put(`${API_URL}/order/${orderId}/assign`, {
      shipperId
    }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Assign Shipper Success:', {
      status: response.status,
      orderId,
      shipperId
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error assigning shipper:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to assign shipper');
  }
};

export const approveOrder = async (orderId: number | string) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.put(`${API_URL}/order/${orderId}/status`, {
      status: 'Đã xác nhận'
    }, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Approve Order Success:', {
      status: response.status,
      orderId
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error approving order:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to approve order');
  }
};

export const cancelOrder = async (orderId: number | string) => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.post(`${API_URL}/orders/${orderId}/cancel`, {}, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Cancel Order Success:', {
      status: response.status,
      orderId
    });
    
    return response.data;
  } catch (error: any) {
    console.error('❌ Error canceling order:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to cancel order');
  }
};

export const getDashboardStats = async (): Promise<DashboardStats> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('You are not logged in');
    }

    const response = await axios.get(`${API_URL}/dashboard/stats`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    
    console.log('✅ Get Dashboard Stats Success:', {
      status: response.status,
      data: response.data
    });
    
    return {
      totalUsers: response.data.totalUsers || 0,
      pendingOrders: response.data.pendingOrders || 0
    };
  } catch (error: any) {
    console.error('❌ Error getting dashboard stats:', error);
    throw new Error(error.response?.data?.error || error.message || 'Failed to get dashboard statistics');
  }
};
