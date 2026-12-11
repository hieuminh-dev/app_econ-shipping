import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { getBackendImageUrl } from '../../../config/api.config';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getAdminOrders, updateOrderStatus, assignShipper, cancelOrder, getAllUsers, User } from '../../../services/admin.service';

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
  deliveryProof?: {
    photoUrl?: string;
    capturedAt?: string;
  };
}

const AdminOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [shipperModalVisible, setShipperModalVisible] = useState(false);
  const [availableShippers, setAvailableShippers] = useState<User[]>([]);

  const getFullPhotoUrl = (photoUrl: string) => {
    return getBackendImageUrl(photoUrl);
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      const orders = await getAdminOrders();
      console.log('✅ Orders data:', {
        count: orders?.length || 0,
        firstOrder: orders[0],
        hasPhotos: orders[0]?.packagePhotos?.length > 0,
        photoUrls: orders[0]?.packagePhotos
      });
      setOrders(orders);
    } catch (error) {
      console.error('❌ Error loading orders:', error);
      Alert.alert('Lỗi', 'Không thể tải danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const handleUpdateOrderStatus = async (orderId: number | string, newStatus: string) => {
    try {
      await updateOrderStatus(orderId, newStatus);
      setOrders(currentOrders => currentOrders.map(order =>
        order.orderId === orderId
          ? { ...order, status: newStatus }
          : order
      ));
      Alert.alert('Thành công', 'Đã cập nhật trạng thái đơn hàng');
    } catch (error) {
      console.error('Error updating order status:', error);
      Alert.alert('Lỗi', 'Không thể cập nhật trạng thái đơn hàng');
    }
  };

  const handleCancelOrder = (orderId: number | string) => {
    Alert.alert('Hủy đơn hàng', 'Bạn có chắc chắn muốn hủy đơn hàng này?', [
      { text: 'Giữ lại', style: 'cancel' },
      {
        text: 'Hủy đơn',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelOrder(orderId);
            setOrders(currentOrders =>
              currentOrders.map(order =>
                order.orderId === orderId ? { ...order, status: 'Đã huỷ' } : order
              )
            );
            Alert.alert('Thành công', 'Đơn hàng đã được hủy');
          } catch (error) {
            console.error('Error canceling order:', error);
            Alert.alert('Lỗi', 'Không thể hủy đơn hàng. Vui lòng thử lại.');
          }
        },
      },
    ]);
  };

  const handleAssignShipper = async (orderId: number | string, shipperId: number) => {
    try {
      await assignShipper(orderId, shipperId);
      await loadOrders();
      setShipperModalVisible(false);
      Alert.alert('Thành công', 'Đã phân công shipper');
    } catch (error) {
      console.error('Error assigning shipper:', error);
      Alert.alert('Lỗi', 'Không thể phân công shipper');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Chờ xác nhận':
        return 'text-amber-500';
      case 'Đã xác nhận':
        return 'text-green-500';
      case 'Đang giao':
        return 'text-blue-500';
      case 'Đã giao':
        return 'text-green-500';
      case 'Đã huỷ':
        return 'text-red-500';
      default:
        return 'text-gray-900';
    }
  };

  const renderOrderItem = (item: Order) => (
    <View key={item.orderId} className="bg-white p-4 mx-3 my-1.5 rounded-xl shadow-sm">
      <View className="flex flex-row justify-between items-center mb-3 pb-2 border-b border-gray-100 border-solid">
        <Text className="text-lg font-bold text-gray-900">{item.orderName}</Text>
        <Text className={`px-2.5 py-1 rounded-full bg-gray-50 ${getStatusColor(item.status)}`}>
          {item.status}
        </Text>
      </View>

      <Text className="text-base text-gray-700 mb-1.5">Mã đơn: #{item.orderId}</Text>
      <Text className="text-base text-gray-700 mb-1.5">Người đặt: {item.username}</Text>
      <Text className="text-base text-gray-700 mb-3">Giá: {item.price ? item.price.toLocaleString() : 0}đ</Text>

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

        {item.status === 'Chờ xác nhận' && (
          <TouchableOpacity
            className="flex flex-row items-center bg-green-500 px-3 py-2 rounded-lg"
            onPress={() => handleUpdateOrderStatus(item.orderId, 'Đã xác nhận')}
          >
            <MaterialIcons name="check" size={20} color="#fff" />
            <Text className="text-white font-semibold ml-1.5">Xác nhận</Text>
          </TouchableOpacity>
        )}

        {item.status === 'Đã xác nhận' && (
          <TouchableOpacity
            className="flex flex-row items-center bg-blue-500 px-3 py-2 rounded-lg"
            onPress={async () => {
              try {
                const users = await getAllUsers();
                const shippers = users.filter((user: User) => user.role === 'shipper');
                setAvailableShippers(shippers);
                setSelectedOrder(item);
                setShipperModalVisible(true);
              } catch (error) {
                console.error('Error loading shippers:', error);
                Alert.alert('Lỗi', 'Không thể tải danh sách shipper');
              }
            }}
          >
            <MaterialIcons name="local-shipping" size={20} color="#fff" />
            <Text className="text-white font-semibold ml-1.5">Phân công</Text>
          </TouchableOpacity>
        )}

        {(item.status === 'Chờ xác nhận' || item.status === 'Đã xác nhận' || item.status === 'Đang giao') && (
          <TouchableOpacity
            className="flex flex-row items-center bg-red-500 px-3 py-2 rounded-lg"
            onPress={() => handleCancelOrder(item.orderId)}
          >
            <MaterialIcons name="cancel" size={20} color="#fff" />
            <Text className="text-white font-semibold ml-1.5">Hủy đơn</Text>
          </TouchableOpacity>
        )}

      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <StatusBar style="dark" />
      <View className="bg-white px-5 py-4 border-b border-gray-100 border-solid">
        <Text className="text-xl font-bold text-gray-900">Quản lý đơn hàng</Text>
        <Text className="text-sm text-gray-500 mt-1">Duyệt, phân công và theo dõi đơn</Text>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingVertical: 8 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
          />
        }
      >
        {loading && !refreshing ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color="#1768A5" />
            <Text className="text-gray-500 mt-3">Đang tải đơn hàng...</Text>
          </View>
        ) : orders.length === 0 ? (
          <View className="py-16 items-center px-6">
            <MaterialIcons name="inbox" size={48} color="#94A3B8" />
            <Text className="text-gray-700 font-semibold mt-3">Chưa có đơn hàng</Text>
            <Text className="text-gray-500 text-center mt-1">
              Kéo xuống để cập nhật danh sách.
            </Text>
          </View>
        ) : orders.map(item => renderOrderItem(item))}
      </ScrollView>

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
                      style={{ width: '100%', height: 160 }}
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

      <Modal
        animationType="slide"
        transparent={true}
        visible={shipperModalVisible}
        onRequestClose={() => setShipperModalVisible(false)}
      >
        <View className="flex-1 justify-center flex items-center bg-black/50">
          <View className="bg-white w-11/12 rounded-2xl p-5 shadow-xl">
            <Text className="text-xl font-bold text-gray-900 mb-4 text-center">Phân công shipper</Text>
            {availableShippers.length > 0 ? (
              availableShippers.map((shipper) => (
                <TouchableOpacity
                  key={shipper.idUser}
                  className="p-3 border border-gray-200 border-solid rounded-lg mb-2 active:bg-gray-50"
                  onPress={() => handleAssignShipper(selectedOrder?.orderId || 0, shipper.idUser)}
                >
                  <Text className="text-base font-semibold text-gray-800">{shipper.userName}</Text>
                  <Text className="text-sm text-gray-600 mt-1">{shipper.email}</Text>
                </TouchableOpacity>
              ))
            ) : (
              <Text className="text-center text-gray-600">Không có shipper nào khả dụng</Text>
            )}
            <TouchableOpacity
              className="bg-red-500 py-3 rounded-lg mt-2"
              onPress={() => setShipperModalVisible(false)}
            >
              <Text className="text-white font-bold text-center">Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default AdminOrders;