import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { getShipperOrders, updateShipperLocation } from '../../../services/shipper.service';
import { getShipperInfo, ShipperInfo } from '../../../services/user.service';
import { reverseGeoCode } from '../../../services/geocoding.service';
import { registerForPushNotifications } from '../../../services/notifications.service';
import ShipperOrderManagement from './ShipperOrderManagement';
import ShipperSmartShift from './ShipperSmartShift';
import avatar from '../../../assets/images/avatar.jpg';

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
}

const ShipperDashboard = () => {
  const { width } = useWindowDimensions();
  const compactLayout = width < 400;
  const navigation = useNavigation<any>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<string | null>(null);
  const [locationSyncError, setLocationSyncError] = useState<string | null>(null);
  const [shipperInfo, setShipperInfo] = useState<ShipperInfo | null>(null);
  const [currentCoordinates, setCurrentCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [smartShiftVisible, setSmartShiftVisible] = useState(false);
  const [smartShiftOrigin, setSmartShiftOrigin] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    loadOrders();
    loadShipperInfo();
    void registerForPushNotifications('shipper').catch((error) => {
      console.error('Unable to register shipper push notifications:', error);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      let locationSubscription: Location.LocationSubscription | null = null;
      let syncInProgress = false;

      const syncLocation = async (latitude: number, longitude: number) => {
        if (syncInProgress || !isMounted) return;
        syncInProgress = true;
        try {
          await updateShipperLocation(latitude, longitude);
          if (isMounted) setLocationSyncError(null);
        } catch (error) {
          console.error('Error syncing shipper location:', error);
          if (isMounted) {
            setLocationSyncError(
              error instanceof Error ? error.message : 'Không thể cập nhật vị trí shipper'
            );
          }
        } finally {
          syncInProgress = false;
        }
      };

      const startLocationUpdates = async () => {
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== 'granted') {
            if (isMounted) setLocationSyncError('Cấp quyền vị trí để cập nhật đơn đang giao');
            return;
          }

          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          if (isMounted) {
            setCurrentCoordinates({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            });
          }
          void syncLocation(position.coords.latitude, position.coords.longitude);
          void reverseGeoCode({
            lat: position.coords.latitude,
            long: position.coords.longitude,
          }).then((result) => {
            if (isMounted && result) setCurrentLocation(result.address);
          }).catch((error) => {
            console.error('Error resolving shipper dashboard location:', error);
          });

          const subscription = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.Balanced,
              distanceInterval: 25,
              timeInterval: 30000,
            },
            (nextPosition) => {
              if (isMounted) {
                setCurrentCoordinates({
                  latitude: nextPosition.coords.latitude,
                  longitude: nextPosition.coords.longitude,
                });
              }
              void syncLocation(
                nextPosition.coords.latitude,
                nextPosition.coords.longitude
              );
            }
          );
          if (isMounted) {
            locationSubscription = subscription;
          } else {
            subscription.remove();
          }
        } catch (error) {
          console.error('Error getting current location:', error);
          if (isMounted) {
            setLocationSyncError(
              error instanceof Error ? error.message : 'Không thể lấy vị trí hiện tại'
            );
          }
        }
      };

      void startLocationUpdates();
      return () => {
        isMounted = false;
        locationSubscription?.remove();
      };
    }, [])
  );

  const loadOrders = async () => {
    try {
      const result = await getShipperOrders();
      setOrders(Array.isArray(result) ? result : []);
    } catch (error) {
      console.error('Error loading shipper orders:', error);
      Alert.alert('Lỗi', 'Không thể tải danh sách đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  const loadShipperInfo = async () => {
    try {
      setShipperInfo(await getShipperInfo());
    } catch (error) {
      console.error('Error loading shipper information:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadOrders(), loadShipperInfo()]);
    setRefreshing(false);
  };

  const stats = {
    totalOrders: shipperInfo?.totalOrders ?? orders.length,
    delivering:
      shipperInfo?.deliveringOrders ??
      orders.filter((order) => order.status === 'Đang giao').length,
    completed:
      shipperInfo?.completedOrders ??
      orders.filter((order) => order.status === 'Đã giao').length,
    totalRevenue: orders.reduce((sum, order) => sum + order.price, 0),
  };

  const statsCards = [
    {
      icon: 'local-shipping' as const,
      label: 'Đang giao',
      value: stats.delivering,
      color: '#2563EB',
      background: '#E8F0FF',
    },
    {
      icon: 'check-circle' as const,
      label: 'Đã hoàn thành',
      value: stats.completed,
      color: '#0F9F75',
      background: '#E5F7F1',
    },
    {
      icon: 'receipt-long' as const,
      label: 'Tổng đơn hàng',
      value: stats.totalOrders,
      color: '#7753D8',
      background: '#F0ECFF',
    },
    {
      icon: 'account-balance-wallet' as const,
      label: 'Doanh thu',
      value: `${stats.totalRevenue.toLocaleString('vi-VN')}đ`,
      color: '#E27828',
      background: '#FFF1E5',
    },
  ];

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar style="dark" />
        <View style={styles.loading}>
          <MaterialIcons name="local-shipping" size={34} color="#2563EB" />
          <Text style={styles.loadingText}>Đang tải bảng điều khiển...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.profile}>
          <Image source={avatar} style={styles.avatar} />
          <View style={styles.profileText}>
            <Text style={styles.greeting}>Xin chào,</Text>
            <Text style={styles.name} numberOfLines={1}>
              {shipperInfo?.username || 'Shipper'}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Mở tài khoản"
          style={styles.menuButton}
          onPress={() => navigation.navigate('AccountProfile', { role: 'shipper' })}
        >
          <MaterialIcons name="person-outline" size={24} color="#183B5B" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#1769AA" />
        }
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#12395D', '#1768A5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={[styles.heroTop, compactLayout && styles.heroTopCompact]}>
            <View style={[styles.heroTitleBlock, compactLayout && styles.heroTitleBlockCompact]}>
              <Text style={styles.heroEyebrow}>BẢNG ĐIỀU KHIỂN</Text>
              <Text style={styles.heroTitle} numberOfLines={2}>
                Sẵn sàng giao hàng
              </Text>
            </View>
            <View style={[styles.statusBadge, compactLayout && styles.statusBadgeCompact]}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                Đang hoạt động
              </Text>
            </View>
          </View>
          <View style={styles.locationRow}>
            <MaterialIcons name="place" size={19} color="#C9E6FF" />
            <Text style={styles.locationText} numberOfLines={2}>
              {locationSyncError || currentLocation || 'Đang lấy vị trí hiện tại...'}
            </Text>
          </View>
          <View style={styles.earningsDivider} />
          <View style={styles.earningsRow}>
            <View>
              <Text style={styles.earningsLabel}>Doanh thu từ đơn hàng</Text>
              <Text style={styles.earningsValue}>
                {stats.totalRevenue.toLocaleString('vi-VN')}đ
              </Text>
            </View>
            <View style={styles.heroIcon}>
              <MaterialIcons name="trending-up" size={23} color="#FFFFFF" />
            </View>
          </View>
        </LinearGradient>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.smartShiftCard}
          onPress={() => {
            setSmartShiftOrigin(currentCoordinates);
            setSmartShiftVisible(true);
          }}
        >
          <View style={styles.smartShiftIcon}>
            <MaterialIcons name="route" size={23} color="#1768A5" />
          </View>
          <View style={styles.smartShiftCopy}>
            <Text style={styles.smartShiftTitle}>Ca giao hàng thông minh</Text>
            <Text style={styles.smartShiftDescription}>
              Xem tuyến, ETA và ưu tiên đơn cần giao trước
            </Text>
          </View>
          <View style={styles.smartShiftArrow}>
            <MaterialIcons name="arrow-forward" size={19} color="#1768A5" />
          </View>
        </TouchableOpacity>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Hiệu suất của bạn</Text>
            <Text style={styles.sectionSubtitle}>Tình hình đơn hàng hiện tại</Text>
          </View>
          <MaterialIcons name="insights" size={22} color="#6B7F93" />
        </View>

        <View style={styles.statsGrid}>
          {statsCards.map((card) => (
            <View key={card.label} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: card.background }]}>
                <MaterialIcons name={card.icon} size={21} color={card.color} />
              </View>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                {card.value}
              </Text>
              <Text style={styles.statLabel}>{card.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.ordersHeading}>
          <View>
            <Text style={styles.sectionTitle}>Đơn hàng của tôi</Text>
            <Text style={styles.sectionSubtitle}>Cập nhật trạng thái và xem chi tiết</Text>
          </View>
          <View style={styles.orderCount}>
            <Text style={styles.orderCountText}>{orders.length}</Text>
          </View>
        </View>
        <ShipperOrderManagement embedded />
      </ScrollView>

      <ShipperSmartShift
        visible={smartShiftVisible}
        origin={smartShiftOrigin}
        onClose={() => setSmartShiftVisible(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
  header: {
    minHeight: 76,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EDF3',
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E7EFF8',
  },
  profileText: {
    marginLeft: 12,
    flex: 1,
  },
  greeting: {
    color: '#718096',
    fontSize: 13,
    marginBottom: 2,
  },
  name: {
    color: '#183B5B',
    fontSize: 17,
    fontWeight: '700',
  },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 30,
  },
  hero: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 25,
    shadowColor: '#12395D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  heroTopCompact: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  heroTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  heroTitleBlockCompact: {
    flex: 0,
    width: '100%',
  },
  heroEyebrow: {
    color: '#B8DAF5',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
    flexShrink: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 7,
    marginLeft: 8,
    flexShrink: 1,
    maxWidth: '46%',
  },
  statusBadgeCompact: {
    marginLeft: 0,
    marginTop: 10,
    maxWidth: '100%',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#6EE7B7',
    marginRight: 6,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    flexShrink: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  locationText: {
    color: '#E1F0FC',
    fontSize: 13,
    lineHeight: 19,
    marginLeft: 7,
    flex: 1,
  },
  earningsDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.24)',
    marginVertical: 17,
  },
  earningsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  earningsLabel: {
    color: '#C9E3F8',
    fontSize: 12,
    marginBottom: 4,
  },
  earningsValue: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smartShiftCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    marginBottom: 23,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDF4',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 7,
    elevation: 1,
  },
  smartShiftIcon: {
    width: 45,
    height: 45,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: '#EAF3FB',
  },
  smartShiftCopy: { flex: 1, minWidth: 0, marginHorizontal: 11 },
  smartShiftTitle: { color: '#1C344B', fontSize: 13, fontWeight: '800' },
  smartShiftDescription: { color: '#8291A1', fontSize: 10, lineHeight: 15, marginTop: 4 },
  smartShiftArrow: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: '#F1F6FA',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#1C344B',
    fontSize: 18,
    fontWeight: '700',
  },
  sectionSubtitle: {
    color: '#8291A1',
    fontSize: 12,
    marginTop: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 25,
  },
  statCard: {
    width: '48.5%',
    minHeight: 135,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EDF1F5',
  },
  statIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    color: '#1D344A',
    fontSize: 21,
    fontWeight: '800',
  },
  statLabel: {
    color: '#8291A1',
    fontSize: 12,
    marginTop: 3,
  },
  ordersHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  orderCount: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 17,
    backgroundColor: '#E7F0FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderCountText: {
    color: '#1768A5',
    fontSize: 14,
    fontWeight: '700',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#718096',
    fontSize: 14,
    marginTop: 12,
  },
});

export default ShipperDashboard;
