import React, { useCallback, useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, FlatList, ActivityIndicator, Alert, Linking, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { getBackendImageUrl } from '../../../../config/api.config';
import {
  getCustomerOrderDetails,
  getCustomerOrderDestination,
  getDeliveryEstimate
} from '../../../../services/customer.service';
import type { DeliveryEstimate } from '../../../../services/customer.service';
import MapView, { Marker, Region, Polyline, PROVIDER_GOOGLE, PROVIDER_DEFAULT } from 'react-native-maps';
import { decodeRoutePolylines } from '../../../../services/directions.service';
import { Platform } from 'react-native';

interface OrderDetailRouteParams {
  orderId: number | string;
}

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
  shipperLocation?: {
    latitude: number;
    longitude: number;
    updatedAt?: string | number;
  };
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

interface Location {
  lat: number;
  long: number;
}

interface RouteData {
  distance: string;
  duration: string;
  coordinates: { latitude: number; longitude: number }[];
}

const ORDER_REFRESH_INTERVAL_MS = 15000;
const MIN_ESTIMATE_REFRESH_INTERVAL_MS = 60000;
const MAX_SHIPPER_LOCATION_AGE_MS = 15 * 60 * 1000;
const SHIPPING_STATUSES = new Set([
  'approved',
  'delivering',
  'shipped',
  'shipping',
  'đang giao',
  'đang vận chuyển'
]);

const OrderDetailScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params as OrderDetailRouteParams;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [recipientLocation, setRecipientLocation] = useState<Location | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [mapRegion, setMapRegion] = useState<Region | null>(null);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [deliveryEstimate, setDeliveryEstimate] = useState<DeliveryEstimate | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [estimateRefreshToken, setEstimateRefreshToken] = useState(0);
  const mapRef = useRef<MapView>(null);
  const hasLoadedOrderRef = useRef(false);
  const estimateRequestStartedAtRef = useRef(0);
  const forceEstimateRefreshRef = useRef(false);
  const normalizedStatus = order?.status?.trim().toLocaleLowerCase('vi') || '';
  const isShipping = SHIPPING_STATUSES.has(normalizedStatus);

  const openOpenStreetMapAttribution = () => {
    Linking.openURL('https://www.openstreetmap.org/copyright').catch((error) => {
      console.error('Unable to open OpenStreetMap attribution:', error);
    });
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let requestInProgress = false;

      const refreshOrder = async (initialLoad = false) => {
        if (requestInProgress) return;
        requestInProgress = true;
        const showInitialLoading = initialLoad && !hasLoadedOrderRef.current;
        if (showInitialLoading) setLoading(true);

        try {
          const details = await getCustomerOrderDetails(params.orderId);
          if (!active) return;

          setOrder((current) => {
            if (
              current &&
              current.status === details.status &&
              String(current.shipperId ?? '') === String(details.shipperId ?? '') &&
              String(current.shipperLocation?.updatedAt ?? '') ===
                String(details.shipperLocation?.updatedAt ?? '')
            ) {
              return current;
            }
            return details;
          });
          hasLoadedOrderRef.current = true;
        } catch (error) {
          if (!active) return;
          if (showInitialLoading) {
            Alert.alert('Lỗi', error instanceof Error ? error.message : 'Không thể tải chi tiết đơn hàng');
          } else {
            console.error('Error refreshing order tracking:', error);
          }
        } finally {
          requestInProgress = false;
          if (active && showInitialLoading) setLoading(false);
        }
      };

      void refreshOrder(true);
      const intervalId = setInterval(
        () => void refreshOrder(),
        ORDER_REFRESH_INTERVAL_MS
      );

      return () => {
        active = false;
        clearInterval(intervalId);
      };
    }, [params.orderId])
  );

  // Cập nhật vùng hiển thị trên bản đồ khi có vị trí người nhận hoặc vị trí shipper
  useEffect(() => {
    if (isShipping && (recipientLocation || order?.shipperLocation)) {
      updateMapRegion();
    }
  }, [recipientLocation, order?.shipperLocation, isShipping]);

  useEffect(() => {
    if (isShipping && mapRegion) {
      mapRef.current?.animateToRegion(mapRegion, 450);
    }
  }, [isShipping, mapRegion]);

  useEffect(() => {
    if (isShipping && order?.orderId && !recipientLocation) {
      void fetchRecipientLocation(order.orderId);
    }
  }, [isShipping, order?.orderId, recipientLocation]);

  useEffect(() => {
    if (!isShipping || !order?.orderId) {
      setDeliveryEstimate(null);
      setRouteData(null);
      setEstimateError(null);
      return;
    }

    const updatedAt = order.shipperLocation?.updatedAt;
    const updatedAtMs = typeof updatedAt === 'number' ? updatedAt : Date.parse(updatedAt || '');
    const now = Date.now();
    const hasFreshLocation = Number.isFinite(updatedAtMs) &&
      updatedAtMs <= now &&
      now - updatedAtMs <= MAX_SHIPPER_LOCATION_AGE_MS;

    if (!hasFreshLocation) {
      setDeliveryEstimate(null);
      setRouteData(null);
      setEstimateError('Đang chờ shipper gửi vị trí GPS mới.');
      return;
    }

    const forceRefresh = forceEstimateRefreshRef.current;
    forceEstimateRefreshRef.current = false;
    if (
      !forceRefresh &&
      now - estimateRequestStartedAtRef.current < MIN_ESTIMATE_REFRESH_INTERVAL_MS
    ) {
      return;
    }
    estimateRequestStartedAtRef.current = now;

    let active = true;
    setLoadingEstimate(true);
    setEstimateError(null);
    getDeliveryEstimate(order.orderId)
      .then((estimate) => {
        if (active) {
          setDeliveryEstimate(estimate);
        }
      })
      .catch((error) => {
        if (active) {
          setEstimateError(error instanceof Error ? error.message : 'Không thể ước tính thời gian giao');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingEstimate(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    isShipping,
    order?.orderId,
    order?.shipperLocation?.updatedAt,
    estimateRefreshToken
  ]);

  useEffect(() => {
    if (!isShipping || !deliveryEstimate) {
      setRouteData(null);
      return;
    }

    const route = deliveryEstimate.routes.find((option) => option.recommended) ||
      deliveryEstimate.routes[0];
    if (!route) {
      setRouteData(null);
      return;
    }

    setLoadingRoute(true);
    try {
      const coordinates = decodeRoutePolylines(route.polylines);
      const destination = coordinates[coordinates.length - 1];
      setRecipientLocation({ lat: destination.latitude, long: destination.longitude });
      setRouteData({
        distance: route.distanceMeters < 1000
          ? `${Math.round(route.distanceMeters)} m`
          : `${(route.distanceMeters / 1000).toFixed(1)} km`,
        duration: `${Math.max(1, Math.round(route.durationSeconds / 60))} phút`,
        coordinates
      });

      const fitTimeout = setTimeout(() => {
        mapRef.current?.fitToCoordinates(coordinates, {
          edgePadding: { top: 45, right: 45, bottom: 45, left: 45 },
          animated: true
        });
      }, 500);
      return () => clearTimeout(fitTimeout);
    } catch (error) {
      setRouteData(null);
      setEstimateError(error instanceof Error ? error.message : 'Không thể hiển thị tuyến đường');
    } finally {
      setLoadingRoute(false);
    }
  }, [deliveryEstimate, isShipping]);

  const updateMapRegion = () => {
    if (!recipientLocation && !order?.shipperLocation) {
      console.log('Không có dữ liệu vị trí để hiển thị bản đồ');
      return;
    }

    let regionLatitude, regionLongitude;

    // Nếu có cả hai vị trí, lấy điểm giữa làm trung tâm bản đồ
    if (recipientLocation && order?.shipperLocation) {
      regionLatitude = (recipientLocation.lat + order.shipperLocation.latitude) / 2;
      regionLongitude = (recipientLocation.long + order.shipperLocation.longitude) / 2;
      console.log('Cả 2 vị trí: ', { recipientLocation, shipperLocation: order.shipperLocation });
    } 
    // Nếu chỉ có vị trí người nhận
    else if (recipientLocation) {
      regionLatitude = recipientLocation.lat;
      regionLongitude = recipientLocation.long;
      console.log('Chỉ có vị trí người nhận: ', recipientLocation);
    } 
    // Nếu chỉ có vị trí shipper
    else if (order?.shipperLocation) {
      regionLatitude = order.shipperLocation.latitude;
      regionLongitude = order.shipperLocation.longitude;
      console.log('Chỉ có vị trí shipper: ', order.shipperLocation);
    }

    // Tính toán delta để vừa vặn với cả hai vị trí trên bản đồ
    let latDelta = 0.005;
    let longDelta = 0.005;

    if (recipientLocation && order?.shipperLocation) {
      const latDistance = Math.abs(recipientLocation.lat - order.shipperLocation.latitude);
      const longDistance = Math.abs(recipientLocation.long - order.shipperLocation.longitude);
      latDelta = Math.max(0.005, latDistance * 1.5);
      longDelta = Math.max(0.005, longDistance * 1.5);
    }

    const newRegion = {
      latitude: regionLatitude ?? 0,
      longitude: regionLongitude ?? 0,
      latitudeDelta: latDelta,
      longitudeDelta: longDelta,
    };
    
    console.log('Thiết lập mapRegion:', newRegion);
    setMapRegion(newRegion);
  };

  const fetchRecipientLocation = async (orderId: number | string) => {
    try {
      setLoadingLocation(true);
      const location = await getCustomerOrderDestination(orderId);
      setRecipientLocation({ lat: location.lat, long: location.long });
    } catch (error) {
      console.error('Lỗi khi lấy tọa độ từ địa chỉ:', error);
    } finally {
      setLoadingLocation(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status.trim().toLocaleLowerCase('vi')) {
      case 'pending':
      case 'chờ xác nhận':
        return '#f39c12'; // Màu cam
      case 'processing':
      case 'đã xác nhận':
        return '#3498db'; // Màu xanh dương
      case 'shipped':
      case 'shipping':
      case 'delivering':
      case 'đang giao':
      case 'đang vận chuyển':
        return '#2ecc71'; // Màu xanh lá
      case 'delivered':
      case 'completed':
      case 'đã giao':
      case 'hoàn thành':
        return '#27ae60'; // Màu xanh lá đậm
      case 'cancelled':
      case 'canceled':
      case 'đã hủy':
      case 'đã huỷ':
        return '#e74c3c'; // Màu đỏ
      default:
        return '#95a5a6'; // Màu xám
    }
  };

  const getStatusText = (status: string) => {
    switch (status.trim().toLocaleLowerCase('vi')) {
      case 'pending':
      case 'chờ xác nhận':
        return 'Chờ xác nhận';
      case 'processing':
      case 'đã xác nhận':
        return 'Đã xác nhận';
      case 'shipped':
      case 'shipping':
      case 'delivering':
      case 'đang vận chuyển':
      case 'đang giao':
        return 'Đang giao';
      case 'delivered':
      case 'completed':
      case 'đã giao':
      case 'hoàn thành':
        return 'Đã giao';
      case 'cancelled':
      case 'canceled':
      case 'đã hủy':
      case 'đã huỷ':
        return 'Đã hủy';
      default:
        return status;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.trim().toLocaleLowerCase('vi')) {
      case 'pending':
      case 'chờ xác nhận':
        return <Ionicons name="time" size={18} color="#f39c12" />;
      case 'processing':
      case 'đã xác nhận':
        return <Ionicons name="sync" size={18} color="#3498db" />;
      case 'shipped':
      case 'shipping':
      case 'delivering':
      case 'đang giao':
      case 'đang vận chuyển':
        return <Ionicons name="car" size={18} color="#2ecc71" />;
      case 'delivered':
      case 'completed':
      case 'đã giao':
      case 'hoàn thành':
        return <Ionicons name="checkmark-circle" size={18} color="#27ae60" />;
      case 'cancelled':
      case 'canceled':
      case 'đã hủy':
      case 'đã huỷ':
        return <Ionicons name="close-circle" size={18} color="#e74c3c" />;
      default:
        return <Ionicons name="help" size={18} color="#95a5a6" />;
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatPrice = (price: number) => {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
  };

  const formatShipperUpdateTime = (updatedAt?: string | number) => {
    if (!updatedAt) return 'N/A';
    const date = new Date(updatedAt);
    if (Number.isNaN(date.getTime())) return 'N/A';
    return date.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50">
        <ActivityIndicator size="large" color="#3498db" />
        <Text className="mt-3 text-base text-gray-600">Đang tải chi tiết đơn hàng...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50">
        <Ionicons name="alert-circle" size={64} color="#e74c3c" />
        <Text className="mt-3 text-base text-gray-600">Không tìm thấy thông tin đơn hàng</Text>
        <TouchableOpacity 
          className="mt-5 bg-blue-500 px-5 py-3 rounded-lg"
          onPress={() => navigation.goBack()}
        >
          <Text className="text-white font-semibold">Quay lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white">
      <StatusBar style="dark" />
      <View className="flex flex-row items-center pt-12 pb-4 px-5 border-b border-gray-100 border-solid bg-white">
        <TouchableOpacity onPress={() => navigation.goBack()} className="mr-4">
          <Ionicons name="arrow-back" size={24} color="#34495e" />
        </TouchableOpacity>
        <Text className="text-lg font-bold text-gray-800">Chi tiết đơn hàng</Text>
      </View>
      
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 28 }}>
        {isShipping && (
          <View className="px-4 pt-4">
            <View className="mb-3 flex-row items-center justify-between">
              <View>
                <Text className="text-xl font-bold text-slate-900">Theo dõi đơn hàng</Text>
                <Text className="mt-1 text-xs text-slate-500">Mã đơn #{order.orderId}</Text>
              </View>
              <View className="flex-row items-center rounded-full bg-emerald-50 px-3 py-2">
                <View className="mr-2 h-2 w-2 rounded-full bg-emerald-500" />
                <Text className="text-xs font-semibold text-emerald-700">Đang vận chuyển</Text>
              </View>
            </View>

            <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
              {(recipientLocation || order.shipperLocation) && mapRegion ? (
                <View className="relative" style={{ height: 260 }}>
                  <MapView
                    ref={mapRef}
                    provider={Platform.OS === 'ios' ? undefined : PROVIDER_GOOGLE}
                    style={StyleSheet.absoluteFill}
                    initialRegion={mapRegion}
                    mapType="standard"
                    rotateEnabled={false}
                    pitchEnabled={false}
                    showsUserLocation={false}
                    loadingEnabled
                  >
                    {routeData && routeData.coordinates.length > 0 && (
                      <Polyline
                        coordinates={routeData.coordinates}
                        strokeWidth={Platform.OS === 'ios' ? 4 : 5}
                        strokeColor="#2563EB"
                        tappable={false}
                      />
                    )}
                    {recipientLocation && (
                      <Marker
                        coordinate={{
                          latitude: recipientLocation.lat,
                          longitude: recipientLocation.long
                        }}
                        title="Địa chỉ người nhận"
                        description={order.recipient.address}
                      >
                        <View className="items-center justify-center">
                          <Ionicons name="location" size={36} color="#EF4444" />
                        </View>
                      </Marker>
                    )}
                    {order.shipperLocation && (
                      <Marker
                        coordinate={{
                          latitude: order.shipperLocation.latitude,
                          longitude: order.shipperLocation.longitude
                        }}
                        title="Vị trí shipper"
                        description={`Cập nhật lúc ${formatShipperUpdateTime(order.shipperLocation.updatedAt)}`}
                      >
                        <View className="rounded-full border-2 border-white bg-blue-600 p-2">
                          <Ionicons name="car" size={16} color="#FFFFFF" />
                        </View>
                      </Marker>
                    )}
                  </MapView>
                  <TouchableOpacity
                    accessibilityRole="link"
                    accessibilityLabel="OpenStreetMap copyright and attribution"
                    className="absolute bottom-2 right-2 rounded bg-white/90 px-2 py-1"
                    onPress={openOpenStreetMapAttribution}
                  >
                    <Text className="text-[10px] text-slate-700">© OpenStreetMap contributors</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="items-center justify-center bg-slate-100" style={{ height: 260 }}>
                  {loadingLocation || loadingRoute ? (
                    <ActivityIndicator size="large" color="#2563EB" />
                  ) : (
                    <>
                      <Ionicons name="location-outline" size={32} color="#64748B" />
                      <Text className="mt-2 text-sm text-slate-600">
                        Đang chờ vị trí giao hàng
                      </Text>
                    </>
                  )}
                </View>
              )}
            </View>

            {routeData && (
              <View className="mt-3 flex-row items-center rounded-2xl bg-blue-50 p-4">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-blue-100">
                  <Ionicons name="navigate" size={20} color="#2563EB" />
                </View>
                <View className="flex-1">
                  <Text className="text-xs font-medium text-blue-700">Lộ trình hiện tại</Text>
                  <Text className="mt-1 text-sm font-bold text-slate-900">
                    {routeData.distance} · khoảng {routeData.duration}
                  </Text>
                </View>
              </View>
            )}

            <View className="mt-3 rounded-2xl border border-slate-200 bg-white p-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 flex-row">
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
                    <Ionicons name="time-outline" size={21} color="#D97706" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-bold text-slate-900">Thời gian giao dự kiến</Text>
                    <Text className="mt-1 text-xs leading-5 text-slate-500">
                      Ước tính từ vị trí GPS gần nhất của shipper.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Cập nhật thời gian giao dự kiến"
                  className="ml-2 rounded-lg bg-blue-50 px-3 py-2"
                  onPress={() => {
                    forceEstimateRefreshRef.current = true;
                    setEstimateRefreshToken((current) => current + 1);
                  }}
                  disabled={loadingEstimate}
                >
                  {loadingEstimate ? (
                    <ActivityIndicator size="small" color="#2563EB" />
                  ) : (
                    <Ionicons name="refresh" size={18} color="#2563EB" />
                  )}
                </TouchableOpacity>
              </View>

              {estimateError && (
                <View className="mt-3 flex-row items-start rounded-xl bg-amber-50 p-3">
                  <Ionicons name="information-circle-outline" size={17} color="#B45309" />
                  <Text className="ml-2 flex-1 text-xs leading-5 text-amber-800">{estimateError}</Text>
                </View>
              )}

              {deliveryEstimate?.routes.map((option) => (
                <View
                  key={option.id}
                  className="mt-3 flex-row items-center justify-between rounded-xl bg-slate-50 p-3"
                >
                  <View className="mr-2 flex-1">
                    <Text className="text-sm font-semibold text-slate-800">
                      {option.recommended ? 'Tuyến đề xuất' : `Tuyến thay thế ${option.id}`}
                    </Text>
                    <Text className="mt-1 text-xs text-slate-500">
                      {(option.distanceMeters / 1000).toFixed(1)} km · cập nhật GPS{' '}
                      {formatShipperUpdateTime(deliveryEstimate.shipperLocationUpdatedAt)}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-base font-bold text-blue-700">
                      {new Date(option.estimatedArrival).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </Text>
                    <Text className="mt-1 text-xs text-slate-500">
                      khoảng {Math.max(1, Math.round(option.durationSeconds / 60))} phút
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View className="p-4 mt-4">
          <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
            <Text className="text-base font-bold text-gray-800 mb-3">Thông tin đơn hàng</Text>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Mã đơn hàng:</Text>
              <Text className="flex-1 text-sm text-gray-800">#{order.orderId}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Tên đơn hàng:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.orderName}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Ngày tạo:</Text>
              <Text className="flex-1 text-sm text-gray-800">{formatDate(order.createdAt)}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Giá trị:</Text>
              <Text className="flex-1 text-sm text-gray-800">{formatPrice(order.price)}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Trạng thái:</Text>
              <View className="flex flex-row items-center px-2 py-1 rounded-full bg-opacity-20" style={{ backgroundColor: getStatusColor(order.status) + '20' }}>
                <View className="mr-1">
                  {getStatusIcon(order.status)}
                </View>
                <Text className="text-sm font-semibold" style={{ color: getStatusColor(order.status) }}>
                  {getStatusText(order.status)}
                </Text>
              </View>
            </View>
            {order.description && (
              <View className="flex flex-row items-center mb-2">
                <Text className="w-32 text-sm text-gray-600">Mô tả:</Text>
                <Text className="flex-1 text-sm text-gray-800">{order.description}</Text>
              </View>
            )}
          </View>

          <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
            <Text className="text-base font-bold text-gray-800 mb-3">Thông tin người gửi</Text>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Tên:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.sender.name}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Số điện thoại:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.sender.phone}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Địa chỉ:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.sender.address}</Text>
            </View>
          </View>

          <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
            <Text className="text-base font-bold text-gray-800 mb-3">Thông tin người nhận</Text>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Tên:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.recipient.name}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Số điện thoại:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.recipient.phone}</Text>
            </View>
            <View className="flex flex-row items-center mb-2">
              <Text className="w-32 text-sm text-gray-600">Địa chỉ:</Text>
              <Text className="flex-1 text-sm text-gray-800">{order.recipient.address}</Text>
            </View>
          </View>

          {order.shipperId ? (
            <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
              <Text className="text-base font-bold text-gray-800 mb-3">Shipper phụ trách</Text>
              <View className="flex flex-row items-center mb-2">
                <Text className="w-32 text-sm text-gray-600">Tên:</Text>
                <Text className="flex-1 text-sm text-gray-800">
                  {order.shipper?.name || order.shipperName || 'Đang cập nhật'}
                </Text>
              </View>
              <View className="flex flex-row items-center">
                <Text className="w-32 text-sm text-gray-600">Số điện thoại:</Text>
                <Text className="flex-1 text-sm text-gray-800">
                  {order.shipper?.phone || order.shipperPhone || 'Chưa cập nhật'}
                </Text>
              </View>
            </View>
          ) : null}

          {order.deliveryOtp ? (
            <View className="mb-5 bg-blue-50 rounded-xl p-4 border border-blue-100">
              <View className="flex-row items-center">
                <Ionicons name="shield-checkmark-outline" size={20} color="#1768A5" />
                <Text className="text-sm font-bold text-blue-900 ml-2">Mã xác nhận người nhận</Text>
              </View>
              <Text className="text-3xl font-extrabold tracking-widest text-blue-800 mt-3">
                {order.deliveryOtp}
              </Text>
              <Text className="text-xs leading-5 text-blue-700 mt-2">
                Chia sẻ mã này riêng với người nhận để họ đưa shipper khi nhận hàng. Shipper không thể xem mã.
              </Text>
            </View>
          ) : null}

          {order.packagePhotos && order.packagePhotos.length > 0 && (
            <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
              <Text className="text-base font-bold text-gray-800 mb-3">Hình ảnh gói hàng</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="py-1">
                {order.packagePhotos.map((item, index) => (
                  <Image
                    key={`photo-${index}`}
                    source={{ uri: getBackendImageUrl(item) }}
                    className="w-60 h-60 rounded-lg mr-2"
                    resizeMode="cover"
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {order.deliveryProof?.photoUrl && (
            <View className="mb-5 bg-white rounded-xl p-4 shadow-sm">
              <Text className="text-base font-bold text-gray-800 mb-3">Ảnh xác nhận giao hàng</Text>
              <Image
                source={{ uri: getBackendImageUrl(order.deliveryProof.photoUrl) }}
                className="w-full h-60 rounded-lg"
                resizeMode="cover"
              />
              {order.deliveryProof.capturedAt ? (
                <Text className="text-xs text-gray-500 mt-2">
                  Ghi nhận lúc {new Date(order.deliveryProof.capturedAt).toLocaleString('vi-VN')}
                </Text>
              ) : null}
              {order.deliveryProof.location ? (
                <Text className="text-xs text-emerald-700 mt-1">
                  GPS giao hàng đã xác minh
                  {Number.isFinite(Number(order.deliveryProof.location.distanceFromRecipientMeters))
                    ? ` · cách địa chỉ nhận ${Math.round(Number(order.deliveryProof.location.distanceFromRecipientMeters))} m`
                    : ''}
                </Text>
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default OrderDetailScreen; 