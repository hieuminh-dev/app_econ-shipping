import axios from 'axios';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { getAuthToken } from '../config/auth.config';
import { API_BASE_URL } from '../config/api.config';

const API_URL = API_BASE_URL;

interface OrderData {
  orderName: string;
  description?: string;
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
  price: number;
  packagePhotos?: string[];
  orderId?: number;
  status?: string;
  createdAt?: string;
}

/**
 * Tạo đơn hàng mới
 * @param orderData Dữ liệu đơn hàng
 * @returns Kết quả từ API
 */
export const createOrder = async (orderData: OrderData) => {
  console.log('🚀 Calling Create Order API:', {
    url: `${API_URL}/orders`,
    photoCount: orderData.packagePhotos?.length || 0
  });

  try {
    // Chuẩn bị dữ liệu để gửi
    const requestData: {
      orderName: string;
      description?: string;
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
      price: number;
      packagePhotos: string[];
    } = {
      orderName: orderData.orderName,
      description: orderData.description,
      sender: {
        name: orderData.sender.name,
        phone: orderData.sender.phone,
        address: orderData.sender.address
      },
      recipient: {
        name: orderData.recipient.name,
        phone: orderData.recipient.phone,
        address: orderData.recipient.address
      },
      price: orderData.price,
      packagePhotos: []
    };

    // Xử lý và chuyển đổi ảnh sang base64
    if (orderData.packagePhotos && orderData.packagePhotos.length > 0) {
      const base64Photos = [];
      const MAX_BASE64_SIZE = 1024 * 1024; // 1MB

      for (let i = 0; i < orderData.packagePhotos.length; i++) {
        const photoUri = orderData.packagePhotos[i];
        const fileInfo = await FileSystem.getInfoAsync(photoUri);

        if (!fileInfo.exists) {
          throw new Error(`Không tìm thấy ảnh đính kèm số ${i + 1}. Vui lòng chọn lại ảnh.`);
        }

        const manipResult = await ImageManipulator.manipulateAsync(
          photoUri,
          [{ resize: { width: 600, height: 600 } }],
          { compress: 0.3, format: ImageManipulator.SaveFormat.JPEG }
        );

        const base64 = await FileSystem.readAsStringAsync(manipResult.uri, {
          encoding: FileSystem.EncodingType.Base64
        });

        if (base64.length > MAX_BASE64_SIZE) {
          console.warn(`Ảnh ${i + 1} có kích thước lớn (${Math.round(base64.length / 1024)}KB).`);
        }

        base64Photos.push(`data:image/jpeg;base64,${base64}`);
      }
      requestData.packagePhotos = base64Photos;
    }

    // Lấy token xác thực
    const token = await getAuthToken();
    if (!token) {
      console.error('Token không tồn tại trong AsyncStorage');
      throw new Error('Vui lòng đăng nhập để thực hiện chức năng này');
    }

    // Gửi request
    const response = await axios.post(`${API_URL}/orders`, requestData, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    console.log('✅ Create Order Success:', {
      status: response.status,
      orderId: response.data?.order?.orderId
    });

    return response.data;
  } catch (error: any) {
    const message = axios.isAxiosError<{ error?: string }>(error)
      ? error.response?.data?.error ||
        (error.response
          ? `Máy chủ trả về lỗi ${error.response.status}. Vui lòng thử lại sau.`
          : 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng.')
      : error instanceof Error
        ? error.message
        : 'Không thể tạo đơn hàng. Vui lòng thử lại sau.';
    console.error(
      '❌ Create Order Error:',
      message
    );
    throw new Error(message);
  }
};

/**
 * Lấy danh sách đơn hàng
 * @returns Danh sách đơn hàng
 */
/**
 * Lấy chi ngtiết đơn hà
 * @param orderId ID của đơn hàng
 * @returns Chi tiết đơn hàng
 */
export const getOrderDetail = async (orderId: number | string) => {
  try {
    const token = await getAuthToken();
    if (!token) {
      console.error('Token không tồn tại trong AsyncStorage');
      throw new Error('Vui lòng đăng nhập để thực hiện chức năng này');
    }

    const response = await axios.get(`${API_URL}/customer/orders/${encodeURIComponent(orderId)}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi lấy chi tiết đơn hàng');
    }

    if (response.data.error) {
      throw new Error(response.data.error);
    }

    // Chuyển đổi base64 thành URI cho hình ảnh
    const orderData = response.data;
    if (orderData.packagePhotos && orderData.packagePhotos.length > 0) {
      orderData.packagePhotos = orderData.packagePhotos.map((base64String: string) => {
        if (!base64String.startsWith('data:image')) {
          return `data:image/jpeg;base64,${base64String}`;
        }
        return base64String;
      });
    }

    return orderData;
  } catch (error) {
    console.error('❌ Get Order Detail Error:', error);
    throw error;
  }
};

export const getOrders = async () => {
  try {
    const token = await getAuthToken();
    if (!token) {
      console.error('Token không tồn tại trong AsyncStorage');
      throw new Error('Vui lòng đăng nhập để thực hiện chức năng này');
    }

    const response = await axios.get(`${API_URL}/customer/orders`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (response.status >= 400) {
      throw new Error(response.data.message || 'Lỗi khi lấy danh sách đơn hàng');
    }

    if (response.data.error) {
      throw new Error(response.data.error);
    }

    return response.data;
  } catch (error) {
    console.error('❌ Get Orders Error:', error);
    throw error;
  }
};