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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { logout } from '../../../services/auth.service';
import { getDashboardStats } from '../../../services/admin.service';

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
  const [userCount, setUserCount] = useState(0);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchDashboardStats();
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
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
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
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchDashboardStats(true)}
            tintColor="#1768A5"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#12395D', '#1768A5']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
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
          <Text style={styles.eyebrow}>SFLASH • QUẢN TRỊ</Text>
          <Text style={styles.title}>Bảng điều khiển</Text>
          <Text style={styles.subtitle}>Tổng quan hoạt động hệ thống của bạn.</Text>
          <View style={styles.heroFoot}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>Hệ thống đang hoạt động</Text>
            <Ionicons name="sparkles-outline" size={17} color="#C6E4FC" />
          </View>
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>Tổng quan</Text>
            <Text style={styles.sectionSubtitle}>Các chỉ số cần theo dõi</Text>
          </View>
          {loading && <ActivityIndicator size="small" color="#1768A5" />}
        </View>

        <View style={styles.statsRow}>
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

        <View style={styles.menuGrid}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="button"
              onPress={() => handleMenuPress(item.id)}
              style={styles.menuCard}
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
  },
  hero: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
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
});

export default AdminMenu;
