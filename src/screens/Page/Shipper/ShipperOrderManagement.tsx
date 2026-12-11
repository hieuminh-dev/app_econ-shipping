import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  RefreshControl,
  Alert,
  Image,
  ScrollView,
  ActivityIndicator
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { getBackendImageUrl } from '../../../config/api.config';
import { getShipperOrders, updateOrderStatus } from "../../../services/shipper.service";

interface Order {
  orderId: number;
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
  createdAt: string;
  description: string;
  deliveryProof?: {
    photoUrl?: string;
  };
}

interface ShipperOrderManagementProps {
  embedded?: boolean;
}

const ShipperOrderManagement = ({ embedded = false }: ShipperOrderManagementProps) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [submittingProofOrderId, setSubmittingProofOrderId] = useState<number | null>(null);

  const getFullPhotoUrl = (photoUrl: string) => {
    return getBackendImageUrl(photoUrl);
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setOrders(await getShipperOrders());
    } catch (error) {
      console.error('❌ Error loading orders:', error);
      Alert.alert('Lỗi', 'Không thể tải danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  } 

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    newStatus: string,
    deliveryProofPhoto?: string
  ) => {
    try {
      if (deliveryProofPhoto) setSubmittingProofOrderId(orderId);
      const response = await updateOrderStatus(orderId, newStatus, deliveryProofPhoto);
      setOrders(currentOrders => currentOrders.map(order =>
        order.orderId === orderId
          ? {
              ...order,
              status: newStatus,
              deliveryProof: response.order?.deliveryProof || order.deliveryProof
            }
          : order
      ));
      Alert.alert('Thành công', 'Đã cập nhật trạng thái đơn hàng');
    } catch (error) {
      console.error('Error updating order status:', error);
      Alert.alert(
        'Lỗi',
        error instanceof Error ? error.message : 'Không thể cập nhật trạng thái đơn hàng'
      );
    } finally {
      setSubmittingProofOrderId(null);
    }
  };

  const chooseDeliveryProof = async (orderId: number, source: 'camera' | 'library') => {
    try {
      const permission = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Cần cấp quyền',
          source === 'camera'
            ? 'Vui lòng cho phép ứng dụng sử dụng camera để chụp ảnh giao hàng.'
            : 'Vui lòng cho phép ứng dụng truy cập thư viện ảnh.'
        );
        return;
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8
          });
      if (result.canceled || !result.assets[0]) return;

      const { width, height, uri } = result.assets[0];
      const resize = width >= height ? { width: 1200 } : { height: 1200 };
      const compressed = await ImageManipulator.manipulateAsync(
        uri,
        [{ resize }],
        { compress: 0.65, format: ImageManipulator.SaveFormat.JPEG }
      );
      const base64 = await FileSystem.readAsStringAsync(compressed.uri, {
        encoding: FileSystem.EncodingType.Base64
      });
      if (!base64) {
        Alert.alert('Lỗi', 'Không thể đọc ảnh đã chọn. Vui lòng thử lại.');
        return;
      }

      await handleUpdateOrderStatus(orderId, 'Đã giao', `data:image/jpeg;base64,${base64}`);
    } catch (error) {
      console.error('Error preparing delivery proof:', error);
      Alert.alert(
        'Lỗi',
        error instanceof Error ? error.message : 'Không thể chuẩn bị ảnh giao hàng'
      );
    }
  };

  const requestDeliveryProof = (orderId: number) => {
    Alert.alert('Xác nhận giao hàng', 'Chụp ảnh hoặc chọn ảnh làm bằng chứng giao hàng.', [
      { text: 'Chụp ảnh', onPress: () => void chooseDeliveryProof(orderId, 'camera') },
      { text: 'Chọn ảnh', onPress: () => void chooseDeliveryProof(orderId, 'library') },
      { text: 'Hủy', style: 'cancel' }
    ]);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Đã xác nhận':
        return 'text-green-600 bg-green-100';
      case 'Đang giao':
        return 'text-blue-600 bg-blue-100';
      case 'Đã giao':
        return 'text-green-600 bg-green-100';
      case 'Đã huỷ':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-900';
    }
  };

  const renderOrderItem = (item: Order) => (
    <View key={item.orderId} className="bg-white p-4 mx-3 my-1.5 rounded-xl shadow-sm">
      <View className="flex flex-row justify-between items-center mb-3 pb-2 border-b border-gray-100 border-solid">
        <View>
          <Text className="text-lg font-bold text-gray-900">{item.orderName}</Text>
          <Text className="text-sm text-gray-500 mt-1">Mã đơn: {item.orderId}</Text>
        </View>
        <Text className={`px-3 py-1.5 rounded-full ${getStatusColor(item.status)} bg-opacity-10 font-medium`}>
          {item.status}
        </Text>
      </View>

      <View className="mb-4">
        <View className="flex flex-row items-center mb-2">
          <MaterialIcons name="person" size={18} color="#4B5563" />
          <Text className="text-base text-gray-700 ml-2">Người đặt: {item.username}</Text>
        </View>
        <View className="flex flex-row items-center mb-2">
          <MaterialIcons name="local-shipping" size={18} color="#4B5563" />
          <Text className="text-base text-gray-700 ml-2">Địa chỉ giao: {item.recipient.address}</Text>
        </View>
        <View className="flex flex-row items-center">
          <MaterialIcons name="attach-money" size={18} color="#4B5563" />
          <Text className="text-base text-gray-700 ml-2">Giá: {item.price.toLocaleString()}đ</Text>
        </View>
      </View>

      <View className="flex flex-row justify-end items-center pt-2 border-t border-gray-100 border-solid">
        <TouchableOpacity
          className="flex flex-row items-center bg-blue-600 px-3 py-2 rounded-lg mr-2"
          onPress={() => {
            setSelectedOrder(item);
            setModalVisible(true);
          }}
        >
          <MaterialIcons name="info" size={20} color="#fff" />
          <Text className="text-white font-semibold ml-1.5">Chi tiết</Text>
        </TouchableOpacity>

        {item.status === 'Đã xác nhận' && (
          <TouchableOpacity
            className="flex flex-row items-center bg-blue-500 px-3 py-2 rounded-lg"
            onPress={() => handleUpdateOrderStatus(item.orderId, 'Đang giao')}
          >
            <MaterialIcons name="local-shipping" size={20} color="#fff" />
            <Text className="text-white font-semibold ml-1.5">Bắt đầu giao</Text>
          </TouchableOpacity>
        )}

        {item.status === 'Đang giao' && (
          <TouchableOpacity
            className="flex flex-row items-center bg-green-500 px-3 py-2 rounded-lg"
            disabled={submittingProofOrderId === item.orderId}
            onPress={() => requestDeliveryProof(item.orderId)}
          >
            {submittingProofOrderId === item.orderId ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <MaterialIcons name="check" size={20} color="#fff" />
            )}
            <Text className="text-white font-semibold ml-1.5">Giao xong + ảnh</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  return (
    <View className={embedded ? '' : 'flex-1 bg-gray-50'}>
      {loading ? (
        <View className="flex-1 justify-center flex items-center">
          <Text className="text-gray-600 text-lg">Đang tải...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View className="items-center justify-center bg-white rounded-2xl mx-3 my-2 px-5 py-8">
          <MaterialIcons name="inbox" size={44} color="#94A3B8" />
          <Text className="text-gray-700 text-base font-semibold mt-3">Chưa có đơn hàng nào</Text>
          <Text className="text-gray-500 text-sm mt-1 text-center">
            Kéo xuống để cập nhật danh sách đơn hàng.
          </Text>
          <TouchableOpacity
            className="mt-4 bg-blue-600 px-4 py-2.5 rounded-xl"
            onPress={handleRefresh}
          >
            <Text className="text-white font-semibold">Làm mới</Text>
          </TouchableOpacity>
        </View>
      ) : embedded ? (
        <View>
          {orders.map(item => renderOrderItem(item))}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingVertical: 8 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
            />
          }
        >
          {orders.map(item => renderOrderItem(item))}
        </ScrollView>
      )}

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View className="flex-1 justify-center flex items-center bg-black/50">
          <View className="bg-white w-11/12 rounded-2xl p-5 shadow-xl">
            {selectedOrder && (
              <>
                <Text className="text-xl font-bold text-gray-900 mb-4 text-center">
                  Chi tiết đơn hàng #{selectedOrder.orderId}
                </Text>
                
                <Text className="text-lg font-semibold text-gray-800 mt-3 mb-2">Thông tin người gửi:</Text>
                <Text className="text-base text-gray-700 mb-1">Tên: {selectedOrder.sender.name}</Text>
                <Text className="text-base text-gray-700 mb-1">SĐT: {selectedOrder.sender.phone}</Text>
                <Text className="text-base text-gray-700 mb-4">Địa chỉ: {selectedOrder.sender.address}</Text>

                <Text className="text-lg font-semibold text-gray-800 mb-2">Thông tin người nhận:</Text>
                <Text className="text-base text-gray-700 mb-1">Tên: {selectedOrder.recipient.name}</Text>
                <Text className="text-base text-gray-700 mb-1">SĐT: {selectedOrder.recipient.phone}</Text>
                <Text className="text-base text-gray-700 mb-4">Địa chỉ: {selectedOrder.recipient.address}</Text>

                {selectedOrder.packagePhotos && selectedOrder.packagePhotos.length > 0 && (
                  <>
                    <Text className="text-lg font-semibold text-gray-800 mb-2">Hình ảnh đơn hàng:</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4 h-32">
                      {selectedOrder.packagePhotos.map((photo, index) => (
                          <Image
                            key={index}
                            source={{ uri: getFullPhotoUrl(photo) }}
                            style={{ width: 128, height: 128 }}
                            className="rounded-lg mr-2"
                            resizeMode="cover"
                          />
                      ))}
                    </ScrollView>
                  </>
                )}

                {selectedOrder.deliveryProof?.photoUrl && (
                  <>
                    <Text className="text-lg font-semibold text-gray-800 mb-2">
                      Ảnh xác nhận giao hàng:
                    </Text>
                    <Image
                      source={{ uri: getFullPhotoUrl(selectedOrder.deliveryProof.photoUrl) }}
                      style={{ width: '100%', height: 190 }}
                      className="rounded-lg mb-4"
                      resizeMode="cover"
                    />
                  </>
                )}

                <TouchableOpacity
                  className="bg-red-500 py-3 rounded-lg mt-2"
                  onPress={() => setModalVisible(false)}
                >
                  <Text className="text-white font-bold text-center">Đóng</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default ShipperOrderManagement;