import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { getCustomerInfo, CustomerInfo } from '../../../services/user.service';
import { registerForPushNotifications } from '../../../services/notifications.service';
import promoImage1 from '../../../assets/images/slide1.jpg';
import promoImage2 from '../../../assets/images/slide2.jpg';
import promoImage3 from '../../../assets/images/slide3.jpg';
import AvtCus from '../../../assets/images/AvtCus.jpg';

const CustomerHome = () => {
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const sliderRef = useRef<ScrollViewInstance | null>(null);
  const slideWidth = Math.max(0, width - 36);
  const bannerHeight = Math.min(220, Math.max(165, slideWidth * 0.48));
  const slideGap = 12;

  const sliderImages = [
    { id: 1, image: promoImage1, title: 'Gửi hàng nhanh chóng', subtitle: 'Theo dõi đơn hàng trong từng chặng' },
    { id: 2, image: promoImage2, title: 'Giao hàng an tâm', subtitle: 'Quản lý đơn hàng ngay trên ứng dụng' },
    { id: 3, image: promoImage3, title: 'Kết nối mọi hành trình', subtitle: 'SFlash đồng hành cùng bạn' },
  ];

  const menuItems: {
    id: number;
    title: string;
    description: string;
    icon: keyof typeof Ionicons.glyphMap;
    screen: string;
    tint: string;
    background: string;
  }[] = [
    {
      id: 1,
      title: 'Tạo đơn hàng',
      description: 'Gửi một kiện hàng mới',
      icon: 'add-circle-outline',
      screen: 'CreateOrder',
      tint: '#2367C9',
      background: '#EAF2FF',
    },
    {
      id: 2,
      title: 'Đơn hàng',
      description: 'Theo dõi hành trình gửi',
      icon: 'cube-outline',
      screen: 'OrderHistory',
      tint: '#0A9B79',
      background: '#E6F7F1',
    },
    {
      id: 3,
      title: 'Thống kê',
      description: 'Xem tổng quan đơn hàng',
      icon: 'stats-chart-outline',
      screen: 'Statistics',
      tint: '#7753D8',
      background: '#F0ECFF',
    },
    {
      id: 4,
      title: 'Trợ lý đơn hàng',
      description: 'Hỏi về phí và trạng thái',
      icon: 'chatbubble-ellipses-outline',
      screen: 'OrderAssistant',
      tint: '#D27A2D',
      background: '#FFF2E5',
    },
    {
      id: 5,
      title: 'Hỗ trợ',
      description: 'Nhận trợ giúp khi cần',
      icon: 'headset-outline',
      screen: 'Support',
      tint: '#D04F67',
      background: '#FCEBF0',
    },
  ];

  const fetchCustomerInfo = useCallback(async () => {
    try {
      setCustomerInfo(await getCustomerInfo());
    } catch (error) {
      console.error(
        'Error fetching customer information:',
        error instanceof Error ? error.message : 'Unknown error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomerInfo();
  }, [fetchCustomerInfo]);

  useEffect(() => {
    void registerForPushNotifications('customer').catch((error) => {
      console.error('Unable to register customer push notifications:', error);
    });
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      const nextIndex = (currentIndex + 1) % sliderImages.length;
      sliderRef.current?.scrollTo({
        x: nextIndex * (slideWidth + slideGap),
        animated: true,
      });
      setCurrentIndex(nextIndex);
    }, 4500);

    return () => clearInterval(intervalId);
  }, [currentIndex, slideWidth]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCustomerInfo();
  };

  const handleSlideEnd = (event: { nativeEvent: { contentOffset: { x: number } } }) => {
    const nextIndex = Math.round(event.nativeEvent.contentOffset.x / (slideWidth + slideGap));
    setCurrentIndex(Math.max(0, Math.min(nextIndex, sliderImages.length - 1)));
  };

  const navigateTo = (screen: string) => navigation.navigate(screen);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.greeting}>Xin chào,</Text>
            <Text style={styles.customerName} numberOfLines={1}>
              {customerInfo?.username || 'Khách hàng'}
            </Text>
            <View style={styles.memberBadge}>
              <Ionicons name="person-outline" size={13} color="#1768A5" />
              <Text style={styles.memberLabel}>Khách hàng SFlash</Text>
            </View>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Mở tài khoản"
            style={styles.avatarButton}
            onPress={() => navigation.navigate('AccountProfile', { role: 'customer' })}
          >
            <Image source={AvtCus} style={styles.avatar} />
            <View style={styles.avatarStatus} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#1768A5" />
          }
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.carouselHeader}>
            <View>
              <Text style={styles.sectionTitle}>Giao hàng thật dễ</Text>
              <Text style={styles.sectionSubtitle}>Mọi hành trình trong tầm tay bạn</Text>
            </View>
            <Ionicons name="sparkles-outline" size={20} color="#D27A2D" />
          </View>

          <ScrollView
            ref={sliderRef}
            horizontal
            snapToInterval={slideWidth + slideGap}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleSlideEnd}
            contentContainerStyle={styles.sliderContent}
          >
            {sliderImages.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.92}
                onPress={() => navigateTo('CreateOrder')}
                style={[styles.slide, { width: slideWidth, height: bannerHeight, marginRight: slideGap }]}
              >
                <LinearGradient
                  colors={['#2879B8', '#163B60']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.slideBackground}
                />
                <View style={styles.slideArtworkFrame}>
                  <Image source={item.image} resizeMode="contain" style={styles.slideArtwork} />
                </View>
                <View style={styles.slideCopy}>
                    <View style={styles.slideTag}>
                      <Text style={styles.slideTagText}>SFLASH DELIVERY</Text>
                    </View>
                    <Text style={styles.slideTitle} numberOfLines={2}>{item.title}</Text>
                    <Text style={styles.slideSubtitle} numberOfLines={2}>{item.subtitle}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.indicators}>
            {sliderImages.map((item, index) => (
              <View
                key={item.id}
                style={[styles.indicator, index === currentIndex && styles.activeIndicator]}
              />
            ))}
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Đơn hàng của bạn</Text>
              <Text style={styles.sectionSubtitle}>Cập nhật mới nhất</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => navigateTo('OrderHistory')}
              style={styles.viewAllButton}
            >
              <Text style={styles.viewAllText}>Xem tất cả</Text>
              <Ionicons name="chevron-forward" size={15} color="#1768A5" />
            </TouchableOpacity>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: '#EAF2FF' }]}>
                <Ionicons name="time-outline" size={20} color="#2367C9" />
              </View>
              <View style={styles.statCopy}>
                <Text style={styles.statValue}>{loading ? '—' : customerInfo?.pendingOrders ?? 0}</Text>
                <Text style={styles.statLabel}>Đang xử lý</Text>
              </View>
            </View>
            <View style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: '#E6F7F1' }]}>
                <Ionicons name="checkmark-circle-outline" size={20} color="#0A9B79" />
              </View>
              <View style={styles.statCopy}>
                <Text style={styles.statValue}>{loading ? '—' : customerInfo?.completedOrders ?? 0}</Text>
                <Text style={styles.statLabel}>Đã hoàn thành</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Dịch vụ</Text>
              <Text style={styles.sectionSubtitle}>Chọn việc bạn muốn thực hiện</Text>
            </View>
          </View>

          <View style={styles.serviceGrid}>
            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="button"
                onPress={() => navigateTo(item.screen)}
                activeOpacity={0.78}
                style={styles.serviceCard}
              >
                <View style={[styles.serviceIcon, { backgroundColor: item.background }]}>
                  <Ionicons name={item.icon} size={22} color={item.tint} />
                </View>
                <Text style={styles.serviceTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.serviceDescription} numberOfLines={2}>{item.description}</Text>
                <View style={styles.serviceArrow}>
                  <Ionicons name="arrow-forward" size={14} color={item.tint} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.bottomItem} accessibilityRole="button">
            <Ionicons name="home" size={21} color="#1768A5" />
            <Text style={styles.bottomActiveLabel}>Trang chủ</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomItem}
            accessibilityRole="button"
            onPress={() => navigateTo('OrderHistory')}
          >
            <Ionicons name="cube-outline" size={21} color="#8795A4" />
            <Text style={styles.bottomLabel}>Đơn hàng</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomItem}
            accessibilityRole="button"
            onPress={() => navigateTo('Statistics')}
          >
            <Ionicons name="stats-chart-outline" size={21} color="#8795A4" />
            <Text style={styles.bottomLabel}>Thống kê</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomItem}
            accessibilityRole="button"
            onPress={() => navigation.navigate('AccountProfile', { role: 'customer' })}
          >
            <Ionicons name="person-circle-outline" size={21} color="#8795A4" />
            <Text style={styles.bottomLabel}>Tài khoản</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },
  page: {
    flex: 1,
  },
  header: {
    minHeight: 86,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E7EDF3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCopy: {
    flex: 1,
    paddingRight: 12,
  },
  greeting: {
    color: '#8190A0',
    fontSize: 13,
  },
  customerName: {
    color: '#1C344B',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 1,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  memberLabel: {
    color: '#71869A',
    fontSize: 11,
    marginLeft: 5,
  },
  avatarButton: {
    width: 52,
    height: 52,
    borderRadius: 18,
    padding: 3,
    backgroundColor: '#EAF2FF',
    position: 'relative',
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 15,
  },
  avatarStatus: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#1BB581',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingBottom: 22,
  },
  carouselHeader: {
    paddingHorizontal: 19,
    paddingTop: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    paddingHorizontal: 19,
    marginTop: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: '#1C344B',
    fontSize: 17,
    fontWeight: '700',
  },
  sectionSubtitle: {
    color: '#8795A4',
    fontSize: 12,
    marginTop: 3,
  },
  sliderContent: {
    paddingHorizontal: 18,
  },
  slide: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#1C4C75',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    elevation: 3,
  },
  slideBackground: {
    ...StyleSheet.absoluteFill,
  },
  slideArtworkFrame: {
    width: '48%',
    height: '100%',
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideArtwork: {
    width: '100%',
    height: '100%',
  },
  slideCopy: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 15,
    paddingVertical: 13,
  },
  slideTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 8,
  },
  slideTagText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  slideTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 21,
  },
  slideSubtitle: {
    color: '#DCEBFA',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 5,
  },
  indicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  indicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CFD8E2',
    marginHorizontal: 3,
  },
  activeIndicator: {
    width: 19,
    backgroundColor: '#1768A5',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    color: '#1768A5',
    fontSize: 12,
    fontWeight: '600',
  },
  statsRow: {
    paddingHorizontal: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48.5%',
    minHeight: 81,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDF1F5',
    borderRadius: 17,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statCopy: {
    flex: 1,
    marginLeft: 10,
  },
  statValue: {
    color: '#1D344A',
    fontSize: 19,
    fontWeight: '800',
  },
  statLabel: {
    color: '#8291A1',
    fontSize: 10,
    marginTop: 2,
  },
  serviceGrid: {
    paddingHorizontal: 18,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  serviceCard: {
    width: '48.5%',
    minHeight: 145,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDF1F5',
    borderRadius: 18,
    padding: 13,
    marginBottom: 11,
  },
  serviceIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  serviceTitle: {
    color: '#243B53',
    fontSize: 13,
    fontWeight: '700',
  },
  serviceDescription: {
    color: '#8795A4',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 4,
    paddingRight: 12,
  },
  serviceArrow: {
    position: 'absolute',
    right: 12,
    bottom: 13,
  },
  bottomBar: {
    minHeight: 62,
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E7EDF3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
  },
  bottomItem: {
    minWidth: 62,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomLabel: {
    color: '#8795A4',
    fontSize: 10,
    marginTop: 3,
  },
  bottomActiveLabel: {
    color: '#1768A5',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
});

export default CustomerHome;
