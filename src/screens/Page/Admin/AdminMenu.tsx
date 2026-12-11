import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { logout } from '../../../services/auth.service';
import { getDashboardStats } from '../../../services/admin.service';
import { registerForPushNotifications } from '../../../services/notifications.service';

type MenuItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  background: string;
};

const menuItems: MenuItem[] = [
  {
    id: 'users',
    title: 'Người dùng',
    subtitle: 'Quản lý tài khoản',
    icon: 'people-outline',
    color: '#2367C9',
    background: '#EAF2FF',
  },
  {
    id: 'orders',
    title: 'Đơn hàng',
    subtitle: 'Theo dõi vận chuyển',
    icon: 'cube-outline',
    color: '#0A9B79',
    background: '#E6F7F1',
  },
  {
    id: 'reports',
    title: 'Thống kê',
    subtitle: 'Báo cáo hệ thống',
    icon: 'stats-chart-outline',
    color: '#7753D8',
    background: '#F0ECFF',
  },
  {
    id: 'settings',
    title: 'Cài đặt',
    subtitle: 'Tùy chọn tài khoản',
    icon: 'settings-outline',
    color: '#D27A2D',
    background: '#FFF2E5',
  },
];

const AdminMenu = () => {
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const [userCount, setUserCount] = useState(0);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    fetchDashboardStats();
    void registerForPushNotifications('admin').catch((error) => {
      console.error('Unable to register admin push notifications:', error);
    });
  }, []);

  const fetchDashboardStats = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const stats = await getDashboardStats();
      setUserCount(stats.totalUsers);
      setPendingOrderCount(stats.pendingOrders);
      setLoadError('');
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      setLoadError(error instanceof Error ? error.message : 'Không thể tải số liệu tổng quan.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Xác nhận đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' as never }],
              });
            } catch (error) {
              Alert.alert('Lỗi', 'Không thể đăng xuất. Vui lòng thử lại.');
            }
          },
        },
      ],
    );
  };

  const handleMenuPress = (itemId: string) => {
    switch (itemId) {
      case 'users':
        navigation.navigate('Users' as never);
        break;
      case 'orders':
        navigation.navigate('Orders' as never);
        break;
      case 'reports':
        navigation.navigate('Reports' as never);
        break;
      case 'settings':
        Alert.alert('Cài đặt', 'Chọn tùy chọn', [
          {
            text: 'Cài đặt hệ thống',
            onPress: () => Alert.alert('Thông báo', 'Chức năng đang phát triển'),
          },
          {
            text: 'Thông tin tài khoản',
            onPress: () => Alert.alert('Thông báo', 'Chức năng đang phát triển'),
          },
          { text: 'Đăng xuất', onPress: handleLogout, style: 'destructive' },
          { text: 'Hủy', style: 'cancel' },
        ]);
        break;
      default:
        break;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, isDesktop && styles.desktopContent]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchDashboardStats(true)}
            tintColor="#1768A5"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {isDesktop && (
          <View style={styles.desktopTopBar}>
            <View style={styles.topBarBrand}>
              <View style={styles.topBarMark}>
                <Ionicons name="flash" size={17} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.topBarTitle}>SFlash Admin</Text>
                <Text style={styles.topBarSubtitle}>Trung tâm điều hành</Text>
              </View>
            </View>
            <View style={styles.adminBadge}>
              <Ionicons name="shield-checkmark-outline" size={15} color="#1768A5" />
              <Text style={styles.adminBadgeText}>Quản trị viên</Text>
            </View>
          </View>
        )}
        <LinearGradient
          colors={['#12395D', '#1768A5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, isDesktop && styles.desktopHero]}
        >
          <View style={styles.heroTop}>
            <View style={styles.brandIcon}>
              <Ionicons name="shield-checkmark" size={23} color="#FFFFFF" />
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Đăng xuất"
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Ionicons name="log-out-outline" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text style={styles.eyebrow}>SFLASH • TRUNG TÂM ĐIỀU HÀNH</Text>
          <Text style={[styles.title, isDesktop && styles.desktopTitle]}>Bảng điều khiển</Text>
          <Text style={styles.subtitle}>Theo dõi hoạt động và xử lý công việc quan trọng trong một nơi.</Text>
          <View style={styles.heroFoot}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>Hệ thống đang hoạt động</Text>
            <Ionicons name="sparkles-outline" size={17} color="#C6E4FC" />
          </View>
        </LinearGradient>

        {loadError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color="#B54745" />
            <Text style={styles.errorText}>{loadError}</Text>
            <TouchableOpacity onPress={() => fetchDashboardStats(true)}>
              <Text style={styles.errorAction}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Tổng quan</Text>
            <Text style={styles.sectionSubtitle}>Các chỉ số cần theo dõi</Text>
          </View>
          {loading && <ActivityIndicator size="small" color="#1768A5" />}
        </View>

        <View style={[styles.statsRow, isDesktop && styles.desktopStatsRow]}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#EAF2FF' }]}>
              <Ionicons name="people" size={21} color="#2367C9" />
            </View>
            <Text style={styles.statValue}>{userCount}</Text>
            <Text style={styles.statLabel}>Tổng người dùng</Text>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: '#FFF2E5' }]}>
              <Ionicons name="time" size={21} color="#D27A2D" />
            </View>
            <Text style={styles.statValue}>{pendingOrderCount}</Text>
            <Text style={styles.statLabel}>Đơn chờ xử lý</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Truy cập nhanh</Text>
            <Text style={styles.sectionSubtitle}>Quản lý các khu vực chính</Text>
          </View>
        </View>

        <View style={[styles.menuGrid, isDesktop && styles.desktopMenuGrid]}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="button"
              onPress={() => handleMenuPress(item.id)}
              style={[styles.menuCard, isDesktop && styles.desktopMenuCard]}
              activeOpacity={0.78}
            >
              <View style={[styles.menuIcon, { backgroundColor: item.background }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color="#98A7B6" />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.tipCard}>
          <View style={styles.tipIcon}>
            <Ionicons name="information-circle" size={22} color="#1768A5" />
          </View>
          <View style={styles.tipText}>
            <Text style={styles.tipTitle}>Mẹo quản trị</Text>
            <Text style={styles.tipDescription}>
              Kéo xuống để làm mới các số liệu trên bảng điều khiển.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#12395D',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
  content: {
    paddingBottom: 28,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  desktopContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  desktopTopBar: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
    marginBottom: 15,
  },
  topBarBrand: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topBarMark: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1768A5',
    marginRight: 10,
  },
  topBarTitle: {
    color: '#1C344B',
    fontSize: 13,
    fontWeight: '800',
  },
  topBarSubtitle: {
    color: '#8493A2',
    fontSize: 10,
    marginTop: 2,
  },
  adminBadge: {
    minHeight: 33,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: '#EAF3FB',
  },
  adminBadgeText: {
    color: '#1768A5',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 6,
  },
  hero: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  desktopHero: {
    borderRadius: 26,
    marginBottom: 4,
    minHeight: 235,
    justifyContent: 'center',
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 19,
  },
  brandIcon: {
    width: 43,
    height: 43,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutButton: {
    width: 41,
    height: 41,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    color: '#B8DAF5',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 7,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
  },
  desktopTitle: {
    fontSize: 34,
    letterSpacing: -0.5,
  },
  subtitle: {
    color: '#D6E8F7',
    fontSize: 14,
    marginTop: 7,
  },
  heroFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 19,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#70E1B1',
    marginRight: 8,
  },
  onlineText: {
    color: '#E7F5FF',
    fontSize: 12,
    flex: 1,
  },
  sectionHeader: {
    marginTop: 23,
    marginBottom: 13,
    paddingHorizontal: 19,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  desktopStatsRow: {
    justifyContent: 'flex-start',
    gap: 14,
  },
  statCard: {
    width: '48.5%',
    minHeight: 143,
    padding: 16,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDF1F5',
  },
  statIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statValue: {
    color: '#1D344A',
    fontSize: 24,
    fontWeight: '800',
  },
  statLabel: {
    color: '#8291A1',
    fontSize: 12,
    marginTop: 4,
  },
  menuGrid: {
    paddingHorizontal: 18,
  },
  desktopMenuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  menuCard: {
    minHeight: 76,
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#EDF1F5',
    paddingHorizontal: 13,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  desktopMenuCard: {
    width: '48.8%',
  },
  menuIcon: {
    width: 45,
    height: 45,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    flex: 1,
    marginLeft: 12,
  },
  menuTitle: {
    color: '#243B53',
    fontSize: 14,
    fontWeight: '700',
  },
  menuSubtitle: {
    color: '#8795A4',
    fontSize: 12,
    marginTop: 4,
  },
  tipCard: {
    marginHorizontal: 18,
    marginTop: 6,
    padding: 15,
    borderRadius: 17,
    backgroundColor: '#EAF3FB',
    flexDirection: 'row',
    alignItems: 'center',
  },
  tipIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipText: {
    flex: 1,
    marginLeft: 11,
  },
  tipTitle: {
    color: '#244564',
    fontSize: 13,
    fontWeight: '700',
  },
  tipDescription: {
    color: '#63809A',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  errorBanner: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    marginTop: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFF0EE',
  },
  errorText: {
    flex: 1,
    color: '#A63D39',
    fontSize: 11,
    marginLeft: 8,
  },
  errorAction: {
    color: '#1768A5',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 10,
  },
});

export default AdminMenu;
