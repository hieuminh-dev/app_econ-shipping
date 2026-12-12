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
  ActivityIndicator,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import { getBackendImageUrl } from '../../../config/api.config';
import {
  getShipperOrders,
  updateOrderStatus,
} from '../../../services/shipper.service';
import type { DeliveryProofSubmission } from '../../../services/shipper.service';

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
  const [deliveryProofOrderId, setDeliveryProofOrderId] = useState<number | null>(null);
  const [deliveryOtp, setDeliveryOtp] = useState('');
  const [proofPhotoUri, setProofPhotoUri] = useState<string | null>(null);
  const [proofPhotoDataUrl, setProofPhotoDataUrl] = useState<string | null>(null);
  const [proofError, setProofError] = useState('');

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
    deliveryProof?: DeliveryProofSubmission
  ): Promise<boolean> => {
    try {
      if (deliveryProof) setSubmittingProofOrderId(orderId);
      const response = await updateOrderStatus(orderId, newStatus, deliveryProof);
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
      return true;
    } catch (error) {
      console.error('Error updating order status:', error);
      Alert.alert(
        'Lỗi',
        error instanceof Error ? error.message : 'Không thể cập nhật trạng thái đơn hàng'
      );
      return false;
    } finally {
      setSubmittingProofOrderId(null);
    }
  };

  const chooseDeliveryProof = async (source: 'camera' | 'library') => {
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

      setProofPhotoUri(compressed.uri);
      setProofPhotoDataUrl(`data:image/jpeg;base64,${base64}`);
      setProofError('');
    } catch (error) {
      console.error('Error preparing delivery proof:', error);
      Alert.alert(
        'Lỗi',
        error instanceof Error ? error.message : 'Không thể chuẩn bị ảnh giao hàng'
      );
    }
  };

  const requestDeliveryProof = (orderId: number) => {
    setDeliveryProofOrderId(orderId);
    setDeliveryOtp('');
    setProofPhotoUri(null);
    setProofPhotoDataUrl(null);
    setProofError('');
  };

  const submitDeliveryProof = async () => {
    if (!deliveryProofOrderId) return;
    if (!/^\d{6}$/.test(deliveryOtp)) {
      setProofError('Nhập mã OTP gồm đúng 6 chữ số.');
      return;
    }
    if (!proofPhotoDataUrl) {
      setProofError('Chụp hoặc chọn ảnh xác nhận giao hàng.');
      return;
    }

    setProofError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Cần cấp quyền vị trí để xác nhận GPS tại điểm giao.');
      }
      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const proof: DeliveryProofSubmission = {
        deliveryProofPhoto: proofPhotoDataUrl,
        deliveryOtp,
        location: {
          latitude: currentPosition.coords.latitude,
          longitude: currentPosition.coords.longitude,
        },
      };
      const updated = await handleUpdateOrderStatus(deliveryProofOrderId, 'Đã giao', proof);
      if (updated) {
        setDeliveryProofOrderId(null);
        setDeliveryOtp('');
        setProofPhotoUri(null);
        setProofPhotoDataUrl(null);
      } else {
        setProofError('Chưa thể xác nhận giao hàng. Kiểm tra mã OTP và vị trí rồi thử lại.');
      }
    } catch (error) {
      setProofError(error instanceof Error ? error.message : 'Không thể lấy GPS tại điểm giao.');
    }
  };

  const getStatusColors = (status: string) => {
    const normalizedStatus = status.trim().toLocaleLowerCase('vi');
    if (normalizedStatus.includes('hủy') || normalizedStatus.includes('huỷ')) {
      return { text: '#B54745', background: '#FDE9E7' };
    }
    if (normalizedStatus.includes('đang giao') || normalizedStatus.includes('vận chuyển')) {
      return { text: '#1768A5', background: '#E8F2FB' };
    }
    if (normalizedStatus.includes('đã giao') || normalizedStatus.includes('xác nhận')) {
      return { text: '#16805E', background: '#E7F7EF' };
    }
    if (normalizedStatus.includes('chờ')) {
      return { text: '#A96818', background: '#FFF3DF' };
    }
    return { text: '#5E6F7F', background: '#EEF2F6' };
  };

  const renderOrderItem = (item: Order) => {
    const statusColors = getStatusColors(item.status);
    return (
      <View key={item.orderId} className="bg-white p-4 mx-3 my-1.5 rounded-xl shadow-sm">
        <View className="flex flex-row justify-between items-start mb-3 pb-2 border-b border-gray-100 border-solid">
          <View style={styles.orderHeading}>
            <Text className="text-lg font-bold text-gray-900" numberOfLines={1}>
              {item.orderName}
            </Text>
            <Text className="text-sm text-gray-500 mt-1" numberOfLines={1} ellipsizeMode="middle">
              Mã đơn: {item.orderId}
            </Text>
          </View>
          <View style={[styles.orderStatusBadge, { backgroundColor: statusColors.background }]}>
            <Text
              style={[styles.orderStatusText, { color: statusColors.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {item.status}
            </Text>
          </View>
        </View>

        <View className="mb-4">
          <View className="flex flex-row items-center mb-2">
            <MaterialIcons name="person" size={18} color="#4B5563" />
            <Text className="text-base text-gray-700 ml-2" style={styles.orderDetailText}>
              Người đặt: {item.username}
            </Text>
          </View>
          <View className="flex flex-row items-center mb-2">
            <MaterialIcons name="local-shipping" size={18} color="#4B5563" />
            <Text className="text-base text-gray-700 ml-2" style={styles.orderDetailText}>
              Địa chỉ giao: {item.recipient.address}
            </Text>
          </View>
          <View className="flex flex-row items-center">
            <MaterialIcons name="attach-money" size={18} color="#4B5563" />
            <Text className="text-base text-gray-700 ml-2" style={styles.orderDetailText}>
              Giá: {item.price.toLocaleString()}đ
            </Text>
          </View>
        </View>

        <View className="flex flex-row flex-wrap justify-end items-center pt-2 border-t border-gray-100 border-solid">
          <TouchableOpacity
            className="flex flex-row items-center bg-blue-600 px-3 py-2 rounded-lg mr-2 mt-1"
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
              className="flex flex-row items-center bg-blue-500 px-3 py-2 rounded-lg mt-1"
              onPress={() => handleUpdateOrderStatus(item.orderId, 'Đang giao')}
            >
              <MaterialIcons name="local-shipping" size={20} color="#fff" />
              <Text className="text-white font-semibold ml-1.5">Bắt đầu giao</Text>
            </TouchableOpacity>
          )}

          {item.status === 'Đang giao' && (
            <TouchableOpacity
              className="flex flex-row items-center bg-green-500 px-3 py-2 rounded-lg mt-1"
              disabled={submittingProofOrderId === item.orderId}
              onPress={() => requestDeliveryProof(item.orderId)}
            >
              {submittingProofOrderId === item.orderId ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <MaterialIcons name="check" size={20} color="#fff" />
              )}
              <Text className="text-white font-semibold ml-1.5">Giao xong</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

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

      <Modal
        animationType="slide"
        transparent
        visible={deliveryProofOrderId !== null}
        onRequestClose={() => {
          if (!submittingProofOrderId) setDeliveryProofOrderId(null);
        }}
      >
        <KeyboardAvoidingView
          style={styles.proofBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.proofModal}>
            <View style={styles.proofHeader}>
              <View style={styles.proofHeaderIcon}>
                <MaterialIcons name="verified-user" size={22} color="#1768A5" />
              </View>
              <View style={styles.proofHeaderCopy}>
                <Text style={styles.proofTitle}>Xác nhận giao hàng</Text>
                <Text style={styles.proofSubtitle}>Đơn #{deliveryProofOrderId} · OTP + ảnh + GPS</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Đóng xác nhận giao hàng"
                disabled={submittingProofOrderId !== null}
                onPress={() => setDeliveryProofOrderId(null)}
              >
                <MaterialIcons name="close" size={22} color="#718395" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.proofScroll}
              contentContainerStyle={styles.proofContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.proofLabel}>MÃ OTP CỦA NGƯỜI NHẬN</Text>
              <TextInput
                accessibilityLabel="Nhập mã OTP giao hàng"
                style={styles.otpInput}
                value={deliveryOtp}
                onChangeText={(value) => setDeliveryOtp(value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Nhập 6 chữ số"
                placeholderTextColor="#A0ACB7"
                keyboardType="number-pad"
                maxLength={6}
                editable={submittingProofOrderId === null}
              />
              <Text style={styles.proofHint}>
                Nhập mã do khách hàng chia sẻ sau khi người nhận xác nhận đã nhận hàng.
              </Text>

              <Text style={[styles.proofLabel, styles.photoLabel]}>ẢNH BÀN GIAO</Text>
              {proofPhotoUri ? (
                <Image source={{ uri: proofPhotoUri }} style={styles.proofPreview} resizeMode="cover" />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <MaterialIcons name="add-a-photo" size={25} color="#8193A3" />
                  <Text style={styles.photoPlaceholderText}>Thêm ảnh làm bằng chứng giao hàng</Text>
                </View>
              )}
              <View style={styles.photoActions}>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.photoAction}
                  disabled={submittingProofOrderId !== null}
                  onPress={() => void chooseDeliveryProof('camera')}
                >
                  <MaterialIcons name="photo-camera" size={17} color="#1768A5" />
                  <Text style={styles.photoActionText}>Chụp ảnh</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.photoAction}
                  disabled={submittingProofOrderId !== null}
                  onPress={() => void chooseDeliveryProof('library')}
                >
                  <MaterialIcons name="photo-library" size={17} color="#1768A5" />
                  <Text style={styles.photoActionText}>Thư viện</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.gpsNotice}>
                <MaterialIcons name="my-location" size={18} color="#16805E" />
                <Text style={styles.gpsNoticeText}>
                  Ứng dụng sẽ ghi nhận GPS khi gửi xác nhận. Vị trí cần nằm trong phạm vi 500 m của địa chỉ nhận.
                </Text>
              </View>

              {proofError ? (
                <View style={styles.proofError}>
                  <MaterialIcons name="error-outline" size={17} color="#B54745" />
                  <Text style={styles.proofErrorText}>{proofError}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.submitProofButton,
                  (submittingProofOrderId !== null || !proofPhotoDataUrl || deliveryOtp.length !== 6) &&
                    styles.disabledSubmitProofButton,
                ]}
                disabled={submittingProofOrderId !== null || !proofPhotoDataUrl || deliveryOtp.length !== 6}
                onPress={() => void submitDeliveryProof()}
              >
                {submittingProofOrderId === deliveryProofOrderId ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <MaterialIcons name="check-circle-outline" size={19} color="#FFFFFF" />
                )}
                <Text style={styles.submitProofText}>Xác nhận đã giao</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  orderHeading: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  orderStatusBadge: {
    flexShrink: 1,
    maxWidth: '48%',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
  },
  orderStatusText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  orderDetailText: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
  },
  proofBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(17, 35, 52, 0.48)',
  },
  proofModal: {
    maxHeight: '92%',
    paddingTop: 18,
    paddingHorizontal: 18,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    backgroundColor: '#FFFFFF',
  },
  proofHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EEF3',
  },
  proofHeaderIcon: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#EAF3FB',
  },
  proofHeaderCopy: { flex: 1, marginHorizontal: 10 },
  proofTitle: { color: '#1C344B', fontSize: 16, fontWeight: '800' },
  proofSubtitle: { color: '#8190A0', fontSize: 10, marginTop: 4 },
  proofScroll: { flexShrink: 1 },
  proofContent: { paddingTop: 17, paddingBottom: 26 },
  proofLabel: { color: '#52687C', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  otpInput: {
    height: 52,
    marginTop: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#DDE6ED',
    borderRadius: 12,
    backgroundColor: '#FAFCFD',
    color: '#1C344B',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 6,
    textAlign: 'center',
  },
  proofHint: { color: '#8190A0', fontSize: 10, lineHeight: 15, marginTop: 6 },
  photoLabel: { marginTop: 18 },
  photoPlaceholder: {
    height: 142,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CFD9E1',
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
  },
  photoPlaceholderText: { color: '#8190A0', fontSize: 10, marginTop: 7 },
  proofPreview: { width: '100%', height: 180, marginTop: 8, borderRadius: 13, backgroundColor: '#EEF2F5' },
  photoActions: { flexDirection: 'row', gap: 9, marginTop: 9 },
  photoAction: {
    minHeight: 38,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#EDF5FB',
  },
  photoActionText: { color: '#1768A5', fontSize: 10, fontWeight: '800', marginLeft: 6 },
  gpsNotice: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 13, padding: 11, borderRadius: 11, backgroundColor: '#EAF7F1' },
  gpsNoticeText: { flex: 1, color: '#376E5B', fontSize: 10, lineHeight: 15, marginLeft: 8 },
  proofError: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 11, padding: 10, borderRadius: 10, backgroundColor: '#FFF0EE' },
  proofErrorText: { flex: 1, color: '#A63D39', fontSize: 10, lineHeight: 15, marginLeft: 7 },
  submitProofButton: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    borderRadius: 12,
    backgroundColor: '#16805E',
  },
  disabledSubmitProofButton: { backgroundColor: '#9AB9AD' },
  submitProofText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', marginLeft: 7 },
});

export default ShipperOrderManagement;