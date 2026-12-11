import axios from 'axios';
import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

const API_URL = API_BASE_URL;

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
  deliveryProofPhoto?: string
) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Vui lòng đăng nhập để cập nhật trạng thái đơn hàng');
    }

    const response = await axios.put(
      `${API_URL}/shipper/orders/${orderId}/status`,
      { status, ...(deliveryProofPhoto ? { deliveryProofPhoto } : {}) },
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
    console.error('❌ Error updating order status:', error);
    throw new Error(error.response?.data?.error || error.message || 'Không thể cập nhật trạng thái đơn hàng');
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