import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api.config';

const API_URL = API_BASE_URL;

// Interface cho shipperLocation
interface ShipperLocation {
  latitude: number;
  longitude: number;
  updatedAt?: string | number;
}

// Interface cho Order
interface Order {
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
  shipper?: {
    name: string;
    phone: string;
  } | null;
  createdAt?: string;
  description?: string;
  shipperLocation?: ShipperLocation;
  deliveryProof?: {
    photoUrl?: string;
    capturedAt?: string;
    location?: {
      latitude: number;
      longitude: number;
      distanceFromRecipientMeters?: number;
    };
  };
  deliveryOtp?: string | null;
}

const normalizeShipperLocation = (location?: {
  latitude?: number | string | null;
  longitude?: number | string | null;
  updatedAt?: string | number | null;
} | null): ShipperLocation | undefined => {
  if (
    location?.latitude === null ||
    location?.latitude === undefined ||
    location.longitude === null ||
    location.longitude === undefined
  ) {
    return undefined;
  }

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return undefined;
  }

  return {
    latitude,
    longitude,
    updatedAt: location.updatedAt ?? undefined
  };
};

// Lấy danh sách đơn hàng của khách hàng
export const getCustomerOrders = async (): Promise<Order[]> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem lịch sử đơn hàng');
    }

    const response = await axios.get(`${API_URL}/customer/orders`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status !== 200) {
      throw new Error(response.data.message || 'Lỗi khi lấy lịch sử đơn hàng');
    }

    // Kiểm tra và chuyển đổi dữ liệu trả về thành mảng Order[]
    const responseOrders = Array.isArray(response.data)
      ? response.data
      : response.data?.orders;
    if (!Array.isArray(responseOrders)) {
      throw new Error('Dữ liệu danh sách đơn hàng không hợp lệ');
    }

    let ordersArray = responseOrders;
    
    // Đảm bảo mỗi phần tử trong mảng có đúng cấu trúc của Order
    ordersArray = ordersArray.map(order => ({
      orderId: order.orderId,
      orderName: order.orderName,
      username: order.username,
      price: order.price,
      status: order.status,
      packagePhotos: order.packagePhotos || [],
      sender: {
        name: order.sender?.name || '',
        phone: order.sender?.phone || '',
        address: order.sender?.address || ''
      },
      recipient: {
        name: order.recipient?.name || '',
        phone: order.recipient?.phone || '',
        address: order.recipient?.address || ''
      },
      shipperId: order.shipperId,
      shipperName: order.shipperName,
      shipperPhone: order.shipperPhone,
      shipper: order.shipper,
      createdAt: order.createdAt,
      description: order.description,
      shipperLocation: normalizeShipperLocation(order.shipperLocation)
    }));
    
    console.log('✅ Get Customer Orders Success:', {
      status: response.status,
      count: ordersArray.length
    });
    return ordersArray;
  } catch (error: any) {
    console.error('❌ Error fetching customer orders:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy lịch sử đơn hàng');
  }
};

export interface DeliveryRouteOption {
  id: number;
  distanceMeters: number;
  durationSeconds: number;
  polylines: string[];
  estimatedArrival: string;
  recommended: boolean;
}

export interface DeliveryEstimate {
  generatedAt: string;
  shipperLocationUpdatedAt: string | number;
  routes: DeliveryRouteOption[];
}

export interface CustomerOrderDestination {
  lat: number;
  long: number;
  address: string;
  city: string;
  country: string;
  postalCode: string;
}

export const getCustomerOrderDestination = async (
  orderId: number | string
): Promise<CustomerOrderDestination> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem vị trí người nhận');
    }

    const response = await axios.get(
      `${API_URL}/customer/orders/${encodeURIComponent(orderId)}/destination`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.error || error.message || 'Không thể xác định vị trí người nhận'
    );
  }
};

export const getDeliveryEstimate = async (orderId: number | string): Promise<DeliveryEstimate> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem thời gian giao dự kiến');
    }

    const response = await axios.get(
      `${API_URL}/customer/orders/${encodeURIComponent(orderId)}/estimate`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );

    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.error || error.message || 'Không thể ước tính thời gian giao'
    );
  }
};

export interface OrderAssistantMessage {
  role: 'user' | 'assistant';
  text: string;
}

export const askOrderAssistant = async (
  message: string,
  history: OrderAssistantMessage[]
): Promise<string> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('Vui lòng đăng nhập để sử dụng trợ lý đơn hàng');
    }

    const response = await axios.post(
      `${API_URL}/customer/assistant`,
      { message, history },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    return response.data.answer;
  } catch (error: any) {
    const message = error.response?.data?.error || error.message || 'Trợ lý chưa thể trả lời lúc này';
    const requestId = error.response?.data?.requestId;
    throw new Error(requestId ? `${message} (Mã hỗ trợ: ${requestId})` : message);
  }
};

// Xem chi tiết đơn hàng
export const getCustomerOrderDetails = async (orderId: number | string): Promise<Order> => {
  try {
    const token = await AsyncStorage.getItem('userToken');
    if (!token) {
      throw new Error('Vui lòng đăng nhập để xem chi tiết đơn hàng');
    }

    const response = await axios.get(`${API_URL}/customer/orders/${orderId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi lấy chi tiết đơn hàng');
    }

    // Chuyển đổi và đảm bảo dữ liệu trả về có đúng cấu trúc
    const orderData = response.data;
    const orderDetails: Order = {
      orderId: orderData.orderId,
      orderName: orderData.orderName,
      username: orderData.username,
      price: orderData.price,
      status: orderData.status,
      packagePhotos: orderData.packagePhotos || [],
      sender: {
        name: orderData.sender?.name || '',
        phone: orderData.sender?.phone || '',
        address: orderData.sender?.address || ''
      },
      recipient: {
        name: orderData.recipient?.name || '',
        phone: orderData.recipient?.phone || '',
        address: orderData.recipient?.address || ''
      },
      createdAt: orderData.createdAt,
      description: orderData.description,
      shipperId: orderData.shipperId,
      shipperName: orderData.shipperName,
      shipperPhone: orderData.shipperPhone,
      shipper: orderData.shipper,
      shipperLocation: normalizeShipperLocation(orderData.shipperLocation),
      deliveryProof: orderData.deliveryProof,
      deliveryOtp: orderData.deliveryOtp ?? null
    };

    console.log('✅ Get Customer Order Details Success:', {
      status: response.status,
      orderId,
    });

    return orderDetails;
  } catch (error: any) {
    console.error('❌ Error fetching customer order details:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể lấy chi tiết đơn hàng');
  }
};