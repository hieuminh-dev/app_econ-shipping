import axios from 'axios';
import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

const API_URL = API_BASE_URL;

export interface DeliveryProofSubmission {
  deliveryProofPhoto: string;
  deliveryOtp: string;
  location: {
    latitude: number;
    longitude: number;
  };
}

export interface ShipperRouteStop {
  orderId: string;
  orderName: string;
  status: string;
  recipientAddress: string;
  location: { latitude: number; longitude: number };
  distanceFromPreviousMeters: number;
  durationFromPreviousSeconds: number;
  estimatedArrival: string;
  expectedDeliveryAt: string | null;
  riskLevel: 'overdue' | 'at_risk' | 'on_track' | 'unknown' | string;
  riskReason: string | null;
  recommendationReason: string;
}

export interface ShipperRoutePlan {
  generatedAt: string;
  routeMode: 'recommended' | 'manual';
  origin: { latitude: number; longitude: number };
  stops: ShipperRouteStop[];
  segments: Array<{
    toOrderId: string;
    distanceMeters: number;
    durationSeconds: number;
    polylines: string[];
  }>;
  unroutableStops: Array<{ orderId: string; orderName: string; error: string }>;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  progress: { completed: number; total: number; percent: number };
}

// Lấy danh sách đơn hàng được phân công cho shipper
export const getShipperOrders = async () => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem danh sách đơn hàng');
    }

    const response = await axios.get(`${API_URL}/shipper/orders`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi lấy danh sách đơn hàng');
    }

    const orders = Array.isArray(response.data)
      ? response.data
      : response.data?.orders;
    if (!Array.isArray(orders)) {
      throw new Error('Dữ liệu danh sách đơn hàng không hợp lệ');
    }

    console.log('✅ Get Shipper Orders Success:', {
      status: response.status,
      count: orders.length,
    });
    return orders;
  } catch (error: any) {
    console.error('❌ Error fetching shipper orders:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy danh sách đơn hàng');
  }
};

// Cập nhật trạng thái đơn hàng
export const updateOrderStatus = async (
  orderId: number | string,
  status: string,
  deliveryProof?: DeliveryProofSubmission
) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để cập nhật trạng thái đơn hàng');
    }

    const response = await axios.put(
      `${API_URL}/shipper/orders/${orderId}/status`,
      {
        status,
        ...(deliveryProof
          ? {
              deliveryProofPhoto: deliveryProof.deliveryProofPhoto,
              deliveryOtp: deliveryProof.deliveryOtp,
              deliveryProofLocation: deliveryProof.location,
            }
          : {}),
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi cập nhật trạng thái đơn hàng');
    }

    console.log('✅ Update Order Status Success:', {
      status: response.status,
      orderId,
      newStatus: status
    });

    return response.data;
  } catch (error: any) {
    console.error('❌ Error updating order status:', {
      orderId,
      httpStatus: error.response?.status ?? null,
      code: error.response?.data?.code || 'ORDER_STATUS_UPDATE_FAILED',
    });
    throw new Error(error.response?.data?.error || error.message || 'Không thể cập nhật trạng thái đơn hàng');
  }
};

export const getShipperRoutePlan = async (
  latitude: number,
  longitude: number,
  orderedOrderIds?: string[]
): Promise<ShipperRoutePlan> => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để lập tuyến giao hàng');
    }

    const response = await axios.post<ShipperRoutePlan>(
      `${API_URL}/shipper/route-plan`,
      {
        latitude,
        longitude,
        ...(orderedOrderIds ? { orderedOrderIds } : {}),
      },
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 120000,
      }
    );

    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.error || error.message || 'Không thể lập tuyến giao hàng');
  }
};

// Xem chi tiết đơn hàng
export const getOrderDetails = async (orderId: number | string) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem chi tiết đơn hàng');
    }

    const response = await axios.get(`${API_URL}/shipper/orders/${orderId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi lấy chi tiết đơn hàng');
    }

    console.log('✅ Get Order Details Success:', {
      status: response.status,
      orderId
    });

    return response.data.order ?? response.data;
  } catch (error: any) {
    console.error('❌ Error fetching order details:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy chi tiết đơn hàng');
  }
};

// Cập nhật vị trí hiện tại của shipper lên server
export const updateShipperLocation = async (lat: number, long: number) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để cập nhật vị trí');
    }

    const response = await axios.put(
      `${API_URL}/shipper/location/current`,
      { 
        latitude: lat, 
        longitude: long
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi cập nhật vị trí');
    }

    console.log('✅ Update Shipper Location Success:', {
      status: response.status,
      location: { lat, long }
    });

    return response.data;
  } catch (error: any) {
    console.error('❌ Error updating shipper location:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể cập nhật vị trí shipper');
  }
};