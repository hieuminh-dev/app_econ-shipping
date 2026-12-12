import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { getBackendImageUrl } from '../../../config/api.config';
import {
  assignShipper,
  cancelOrder,
  getAdminOrders,
  getAllUsers,
  Order,
  updateOrderStatus,
  User,
} from '../../../services/admin.service';

type OrderFilter = 'all' | 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled';

const orderFilters: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'shipping', label: 'Đang giao' },
  { value: 'delivered', label: 'Đã giao' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const ORDER_REFRESH_INTERVAL_MS = 10_000;

const getOrderCategory = (status: string): Exclude<OrderFilter, 'all'> | 'other' => {
  const value = status.trim().toLocaleLowerCase('vi');
  if (value.includes('chờ') || value === 'pending') return 'pending';
  if (value.includes('xác nhận') || value === 'approved' || value === 'processing') return 'confirmed';
  if (
    (value.includes('giao') && !value.includes('đã giao')) ||
    value.includes('vận chuyển') ||
    ['shipping', 'shipped', 'delivering', 'in_transit'].includes(value)
  ) return 'shipping';
  if (value.includes('đã giao') || value === 'delivered' || value === 'completed') return 'delivered';
  if (value.includes('hủy') || value.includes('huỷ') || value === 'cancelled' || value === 'canceled') return 'cancelled';
  return 'other';
};

const statusPalette: Record<string, { foreground: string; background: string }> = {
  pending: { foreground: '#A96917', background: '#FFF5E7' },
  confirmed: { foreground: '#216E9F', background: '#EAF4FB' },
  shipping: { foreground: '#5D50B0', background: '#F0EDFF' },
  delivered: { foreground: '#167A5B', background: '#E8F7F1' },
  cancelled: { foreground: '#B54745', background: '#FFF0EE' },
  other: { foreground: '#687B8D', background: '#F0F3F6' },
};

const formatCurrency = (amount: number) => `${Number(amount || 0).toLocaleString('vi-VN')} đ`;

const AdminOrdersWeb = () => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const showTwoColumns = width >= 1180;
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [pendingCancel, setPendingCancel] = useState<Order | null>(null);
  const [availableShippers, setAvailableShippers] = useState<User[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [shipperUsersLoading, setShipperUsersLoading] = useState(true);
  const [shipperOrder, setShipperOrder] = useState<Order | null>(null);
  const [loadingShippers, setLoadingShippers] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestInProgress = useRef(false);
  const knownOrderIds = useRef<Set<string> | null>(null);

  const loadOrders = useCallback(async (refresh = false, showLoading = true) => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    if (refresh) setRefreshing(true);
    else if (showLoading) setLoading(true);
    try {
      const nextOrders = await getAdminOrders();
      if (knownOrderIds.current) {
        const newOrderCount = nextOrders.filter(
          (order) => !knownOrderIds.current?.has(String(order.orderId))
        ).length;
        if (newOrderCount > 0) {
          setNotice(`${newOrderCount} đơn hàng mới vừa được tạo.`);
        }
      }
      knownOrderIds.current = new Set(nextOrders.map((order) => String(order.orderId)));
      setOrders(nextOrders);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Không thể tải danh sách đơn hàng.');
    } finally {
      requestInProgress.current = false;
      if (showLoading) setLoading(false);
      if (refresh) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
    const intervalId = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadOrders(false, false);
      }
    }, ORDER_REFRESH_INTERVAL_MS);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadOrders(false, false);
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', refreshWhenVisible);
    }

    return () => {
      clearInterval(intervalId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', refreshWhenVisible);
      }
    };
  }, [loadOrders]);

  useEffect(() => {
    let active = true;
    getAllUsers()
      .then((users) => {
        if (active) setAdminUsers(users);
      })
      .catch((loadError) => {
        console.error('Unable to load admin user details for orders:', loadError);
      })
      .finally(() => {
        if (active) setShipperUsersLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const result: Record<OrderFilter, number> = {
      all: orders.length,
      pending: 0,
      confirmed: 0,
      shipping: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((order) => {
      const category = getOrderCategory(order.status || '');
      if (category !== 'other') result[category] += 1;
    });
    return result;
  }, [orders]);

  const filteredOrders = useMemo(() => (
    activeFilter === 'all'
      ? orders
      : orders.filter((order) => getOrderCategory(order.status || '') === activeFilter)
  ), [activeFilter, orders]);

  const updateStatus = async (order: Order, status: string) => {
    setError('');
    setNotice('');
    try {
      await updateOrderStatus(order.orderId, status);
      setOrders((current) => current.map((item) => (
        item.orderId === order.orderId ? { ...item, status } : item
      )));
      setNotice(`Đã cập nhật trạng thái đơn #${order.orderId}.`);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Không thể cập nhật đơn hàng.');
    }
  };

  const confirmCancel = async () => {
    if (!pendingCancel) return;
    const order = pendingCancel;
    setPendingCancel(null);
    setError('');
    setNotice('');
    try {
      await cancelOrder(order.orderId);
      setOrders((current) => current.map((item) => (
        item.orderId === order.orderId ? { ...item, status: 'Đã huỷ' } : item
      )));
      setNotice(`Đơn #${order.orderId} đã được hủy.`);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Không thể hủy đơn hàng.');
    }
  };

  const openShipperPicker = async (order: Order) => {
    setLoadingShippers(true);
    setError('');
    setShipperOrder(order);
    try {
      const users = await getAllUsers();
      setAdminUsers(users);
      setAvailableShippers(users.filter((user: User) => user.role === 'shipper'));
    } catch (actionError) {
      setShipperOrder(null);
      setError(actionError instanceof Error ? actionError.message : 'Không thể tải danh sách shipper.');
    } finally {
      setLoadingShippers(false);
    }
  };

  const chooseShipper = async (shipper: User) => {
    if (!shipperOrder) return;
    const order = shipperOrder;
    setError('');
    try {
      await assignShipper(order.orderId, shipper.idUser);
      setShipperOrder(null);
      setNotice(`Đã phân công ${shipper.userName} cho đơn #${order.orderId}.`);
      await loadOrders(true);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Không thể phân công shipper.');
    }
  };

  const renderOrder = (order: Order) => {
    const category = getOrderCategory(order.status || '');
    const palette = statusPalette[category];
    return (
      <View key={order.orderId} style={[styles.orderCard, showTwoColumns && styles.orderCardWide]}>
        <View style={styles.orderCardHeader}>
          <View style={styles.orderIcon}>
            <Ionicons name="cube-outline" size={19} color="#1768A5" />
          </View>
          <View style={styles.orderHeading}>
            <Text style={styles.orderName} numberOfLines={1}>{order.orderName || 'Đơn hàng'}</Text>
            <Text style={styles.orderCode}>Mã đơn · #{order.orderId}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: palette.background }]}>
            <View style={[styles.statusDot, { backgroundColor: palette.foreground }]} />
            <Text
              style={[styles.statusText, { color: palette.foreground }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {order.status || 'Chưa rõ'}
            </Text>
          </View>
        </View>

        <View style={styles.orderMeta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Người đặt</Text>
            <Text style={styles.metaValue} numberOfLines={1}>{order.username || '—'}</Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Phí vận chuyển</Text>
            <Text style={styles.priceValue}>{formatCurrency(order.price)}</Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.secondaryAction} onPress={() => setSelectedOrder(order)}>
            <Ionicons name="eye-outline" size={16} color="#1768A5" />
            <Text style={styles.secondaryActionText}>Chi tiết</Text>
          </TouchableOpacity>
          {category === 'pending' && (
            <TouchableOpacity style={styles.confirmAction} onPress={() => updateStatus(order, 'Đã xác nhận')}>
              <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Xác nhận</Text>
            </TouchableOpacity>
          )}
          {category === 'confirmed' && (
            <TouchableOpacity style={styles.assignAction} onPress={() => openShipperPicker(order)}>
              <Ionicons name="bicycle-outline" size={16} color="#FFFFFF" />
              <Text style={styles.primaryActionText}>Phân công</Text>
            </TouchableOpacity>
          )}
          {['pending', 'confirmed', 'shipping'].includes(category) && (
            <TouchableOpacity style={styles.cancelAction} onPress={() => setPendingCancel(order)}>
              <Text style={styles.cancelActionText}>Hủy đơn</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      <StatusBar style="dark" />
      <View style={[styles.pageHeader, !isDesktop && styles.mobilePageHeader]}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>ĐIỀU PHỐI VẬN CHUYỂN</Text>
          <Text style={[styles.pageTitle, !isDesktop && styles.mobilePageTitle]}>Quản lý đơn hàng</Text>
          <Text style={styles.pageSubtitle}>Duyệt đơn, phân công shipper và tự động đồng bộ danh sách mỗi 10 giây.</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.refreshButton}
          onPress={() => loadOrders(true)}
          disabled={refreshing}
        >
          {refreshing ? <ActivityIndicator size="small" color="#1768A5" /> : <Ionicons name="refresh-outline" size={19} color="#1768A5" />}
          {isDesktop && <Text style={styles.refreshText}>Làm mới</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, !isDesktop && styles.mobileContent]} showsVerticalScrollIndicator={false}>
        <View style={[styles.summaryCard, !isDesktop && styles.mobileSummaryCard]}>
          <View style={styles.summaryIcon}>
            <Ionicons name="file-tray-stacked-outline" size={21} color="#1768A5" />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryLabel}>Tổng đơn hàng</Text>
            <Text style={styles.summaryCount}>{counts.all}</Text>
          </View>
          {isDesktop && <View style={styles.summarySeparator} />}
          <View style={[styles.summaryState, !isDesktop && styles.mobileSummaryState]}>
            <View style={[styles.stateDot, { backgroundColor: '#D99535' }]} />
            <Text style={styles.summaryStateText}>{counts.pending} chờ xác nhận</Text>
          </View>
          <View style={[styles.summaryState, !isDesktop && styles.mobileSummaryState]}>
            <View style={[styles.stateDot, { backgroundColor: '#7365C7' }]} />
            <Text style={styles.summaryStateText}>{counts.shipping} đang giao</Text>
          </View>
          <View style={[styles.summaryState, !isDesktop && styles.mobileSummaryState]}>
            <View style={[styles.stateDot, { backgroundColor: '#21A77B' }]} />
            <Text style={styles.summaryStateText}>{counts.delivered} đã giao</Text>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color="#B54745" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => loadOrders(true)}>
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {notice ? (
          <View style={styles.noticeBanner}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#167A5B" />
            <Text style={styles.noticeText}>{notice}</Text>
            <TouchableOpacity onPress={() => setNotice('')} accessibilityLabel="Đóng thông báo">
              <Ionicons name="close" size={17} color="#43856F" />
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={styles.filterCard}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {orderFilters.map((filter) => (
              <TouchableOpacity
                key={filter.value}
                style={[styles.filterButton, activeFilter === filter.value && styles.activeFilterButton]}
                onPress={() => setActiveFilter(filter.value)}
              >
                <Text style={[styles.filterText, activeFilter === filter.value && styles.activeFilterText]}>
                  {filter.label}
                </Text>
                <Text style={[styles.filterCount, activeFilter === filter.value && styles.activeFilterText]}>
                  {counts[filter.value]}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {loading && !refreshing ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#1768A5" />
            <Text style={styles.loadingText}>Đang tải đơn hàng...</Text>
          </View>
        ) : filteredOrders.length ? (
          <View style={[styles.orderGrid, showTwoColumns && styles.orderGridWide]}>
            {filteredOrders.map(renderOrder)}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="file-tray-outline" size={26} color="#7C91A4" />
            </View>
            <Text style={styles.emptyTitle}>Chưa có đơn hàng phù hợp</Text>
            <Text style={styles.emptyText}>Chọn bộ lọc khác hoặc làm mới danh sách.</Text>
          </View>
        )}
      </ScrollView>

      <Modal transparent animationType="fade" visible={Boolean(selectedOrder)} onRequestClose={() => setSelectedOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.detailModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                <View style={styles.modalIcon}>
                  <Ionicons name="cube-outline" size={20} color="#1768A5" />
                </View>
                <View style={styles.modalHeadingCopy}>
                  <Text style={styles.modalTitle}>Chi tiết đơn hàng</Text>
                  <Text style={styles.modalSubtitle}>#{selectedOrder?.orderId} · {selectedOrder?.orderName}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setSelectedOrder(null)} accessibilityLabel="Đóng chi tiết">
                <Ionicons name="close" size={22} color="#718397" />
              </TouchableOpacity>
            </View>

            {selectedOrder ? (
              <ScrollView style={styles.detailScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.detailSummary}>
                  <View>
                    <Text style={styles.detailLabel}>Trạng thái</Text>
                    <Text style={styles.detailValue}>{selectedOrder.status}</Text>
                  </View>
                  <View style={styles.detailPriceBox}>
                    <Text style={styles.detailLabel}>Phí vận chuyển</Text>
                    <Text style={styles.detailPrice}>{formatCurrency(selectedOrder.price)}</Text>
                  </View>
                </View>

                <View style={styles.peopleGrid}>
                  <View style={styles.personCard}>
                    <Text style={styles.personHeading}>NGƯỜI GỬI</Text>
                    <Text style={styles.personName}>{selectedOrder.sender?.name || '—'}</Text>
                    <Text style={styles.personInfo}>{selectedOrder.sender?.phone || 'Chưa có số điện thoại'}</Text>
                    <Text style={styles.personInfo}>{selectedOrder.sender?.address || 'Chưa có địa chỉ'}</Text>
                  </View>
                  <View style={styles.personCard}>
                    <Text style={styles.personHeading}>NGƯỜI NHẬN</Text>
                    <Text style={styles.personName}>{selectedOrder.recipient?.name || '—'}</Text>
                    <Text style={styles.personInfo}>{selectedOrder.recipient?.phone || 'Chưa có số điện thoại'}</Text>
                    <Text style={styles.personInfo}>{selectedOrder.recipient?.address || 'Chưa có địa chỉ'}</Text>
                  </View>
                </View>

                {(() => {
                  const assignedShipper = adminUsers.find(
                    (user) => String(user.idUser) === String(selectedOrder.shipperId)
                  );
                  const shipperName = selectedOrder.shipperName || assignedShipper?.userName;
                  const shipperPhone = selectedOrder.shipperPhone || assignedShipper?.phone;
                  return (
                    <View style={styles.peopleGrid}>
                      <View style={styles.personCard}>
                        <Text style={styles.personHeading}>SHIPPER PHỤ TRÁCH</Text>
                        <Text style={styles.personName}>
                          {selectedOrder.shipperId
                            ? shipperName || (shipperUsersLoading ? 'Đang tải thông tin...' : 'Chưa có thông tin')
                            : 'Chưa phân công'}
                        </Text>
                        {selectedOrder.shipperId ? (
                          <Text style={styles.personInfo}>
                            {shipperPhone || (shipperUsersLoading ? 'Đang tải số điện thoại...' : 'Chưa cập nhật số điện thoại')}
                          </Text>
                        ) : (
                          <Text style={styles.personInfo}>Đơn hàng chưa được giao cho shipper.</Text>
                        )}
                      </View>
                    </View>
                  );
                })()}

                {selectedOrder.packagePhotos?.length ? (
                  <View style={styles.photoSection}>
                    <Text style={styles.detailSectionTitle}>Ảnh kiện hàng</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {selectedOrder.packagePhotos.map((photo, index) => (
                        <Image
                          key={`${photo}-${index}`}
                          source={{ uri: getBackendImageUrl(photo) }}
                          style={styles.packagePhoto}
                          resizeMode="cover"
                        />
                      ))}
                    </ScrollView>
                  </View>
                ) : null}
                {selectedOrder.deliveryProof?.photoUrl ? (
                  <View style={styles.photoSection}>
                    <Text style={styles.detailSectionTitle}>Ảnh xác nhận giao hàng</Text>
                    <Image
                      source={{ uri: getBackendImageUrl(selectedOrder.deliveryProof.photoUrl) }}
                      style={styles.deliveryProofPhoto}
                      resizeMode="cover"
                    />
                    {selectedOrder.deliveryProof.capturedAt ? (
                      <Text style={styles.proofTimestamp}>
                        Ghi nhận lúc {new Date(selectedOrder.deliveryProof.capturedAt).toLocaleString('vi-VN')}
                      </Text>
                    ) : null}
                    {selectedOrder.deliveryProof.location ? (
                      <Text style={styles.proofTimestamp}>
                        GPS đã xác minh
                        {Number.isFinite(Number(selectedOrder.deliveryProof.location.distanceFromRecipientMeters))
                          ? ` · cách địa chỉ nhận ${Math.round(Number(selectedOrder.deliveryProof.location.distanceFromRecipientMeters))} m`
                          : ''}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(shipperOrder)} onRequestClose={() => setShipperOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.detailModal, styles.shipperModal]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeading}>
                <View style={[styles.modalIcon, styles.shipperIcon]}>
                  <Ionicons name="bicycle-outline" size={20} color="#16805E" />
                </View>
                <View style={styles.modalHeadingCopy}>
                  <Text style={styles.modalTitle}>Phân công shipper</Text>
                  <Text style={styles.modalSubtitle}>Đơn hàng #{shipperOrder?.orderId}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShipperOrder(null)} accessibilityLabel="Đóng phân công">
                <Ionicons name="close" size={22} color="#718397" />
              </TouchableOpacity>
            </View>
            {loadingShippers ? (
              <View style={styles.loadingState}>
                <ActivityIndicator size="large" color="#1768A5" />
                <Text style={styles.loadingText}>Đang tải danh sách shipper...</Text>
              </View>
            ) : availableShippers.length ? (
              <ScrollView style={styles.shipperList}>
                {availableShippers.map((shipper) => (
                  <TouchableOpacity
                    key={shipper.idUser}
                    style={styles.shipperRow}
                    onPress={() => chooseShipper(shipper)}
                  >
                    <View style={styles.shipperAvatar}>
                      <Ionicons name="person-outline" size={19} color="#16805E" />
                    </View>
                    <View style={styles.shipperIdentity}>
                      <Text style={styles.shipperName}>{shipper.userName}</Text>
                      <Text style={styles.shipperEmail}>{shipper.email}</Text>
                    </View>
                    <Ionicons name="arrow-forward-circle-outline" size={22} color="#16805E" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>Chưa có shipper trong hệ thống</Text>
                <Text style={styles.emptyText}>Hãy kiểm tra lại danh sách tài khoản.</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(pendingCancel)} onRequestClose={() => setPendingCancel(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmModal}>
            <View style={styles.cancelIcon}>
              <Ionicons name="close-circle-outline" size={23} color="#B54745" />
            </View>
            <Text style={styles.modalTitle}>Hủy đơn hàng?</Text>
            <Text style={styles.confirmText}>
              Bạn có chắc muốn hủy đơn #{pendingCancel?.orderId}? Trạng thái đơn sẽ được cập nhật trong hệ thống.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity style={styles.keepButton} onPress={() => setPendingCancel(null)}>
                <Text style={styles.keepButtonText}>Quay lại</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteButton} onPress={confirmCancel}>
                <Text style={styles.deleteButtonText}>Xác nhận hủy</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F3F6FA',
  },
  pageHeader: {
    minHeight: 112,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 30,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EEF4',
  },
  mobilePageHeader: {
    minHeight: 96,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headingCopy: { flex: 1 },
  eyebrow: {
    color: '#5082A8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  pageTitle: {
    color: '#1C344B',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 5,
  },
  mobilePageTitle: { fontSize: 20 },
  pageSubtitle: {
    color: '#8291A1',
    fontSize: 12,
    marginTop: 5,
  },
  refreshButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 12,
    backgroundColor: '#EDF5FB',
    marginLeft: 14,
  },
  refreshText: {
    color: '#1768A5',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 7,
  },
  content: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 28,
  },
  mobileContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  summaryCard: {
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 17,
    paddingVertical: 13,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7EDF3',
    marginBottom: 16,
  },
  mobileSummaryCard: {
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 9,
    paddingHorizontal: 13,
  },
  summaryIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  summaryCopy: { marginLeft: 11 },
  summaryLabel: { color: '#8090A0', fontSize: 10 },
  summaryCount: { color: '#1E3B55', fontSize: 20, fontWeight: '800', marginTop: 2 },
  summarySeparator: {
    width: 1,
    height: 38,
    backgroundColor: '#E8EEF3',
    marginHorizontal: 22,
  },
  summaryState: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 19,
  },
  mobileSummaryState: {
    flex: 1,
    minWidth: '40%',
    marginRight: 0,
  },
  stateDot: { width: 7, height: 7, borderRadius: 4, marginRight: 7 },
  summaryStateText: { color: '#718395', fontSize: 10 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFF0EE',
    marginBottom: 12,
  },
  errorText: { flex: 1, color: '#A63D39', fontSize: 11, marginLeft: 8 },
  retryText: { color: '#1768A5', fontSize: 11, fontWeight: '700', marginLeft: 12 },
  noticeBanner: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: '#E9F8F1',
    marginBottom: 12,
  },
  noticeText: { flex: 1, color: '#167A5B', fontSize: 11, marginLeft: 8 },
  filterCard: {
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7EDF3',
    marginBottom: 15,
  },
  filters: { paddingHorizontal: 11, paddingVertical: 9, gap: 6 },
  filterButton: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#F5F7F9',
  },
  activeFilterButton: { backgroundColor: '#EAF3FB' },
  filterText: { color: '#687C8F', fontSize: 10, fontWeight: '600' },
  activeFilterText: { color: '#1768A5' },
  filterCount: { color: '#8797A5', fontSize: 9, fontWeight: '700', marginLeft: 6 },
  orderGrid: { gap: 12 },
  orderGridWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  orderCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7EDF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  orderCardWide: { width: '49.2%' },
  orderCardHeader: { flexDirection: 'row', alignItems: 'center' },
  orderIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  orderHeading: { flex: 1, minWidth: 0, marginHorizontal: 10 },
  orderName: { color: '#243B53', fontSize: 13, fontWeight: '700' },
  orderCode: { color: '#8795A4', fontSize: 10, marginTop: 4 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 9, fontWeight: '700' },
  orderMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 13,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EDF1F5',
  },
  metaItem: { flex: 1 },
  metaLabel: { color: '#8A98A6', fontSize: 9 },
  metaValue: { color: '#465F74', fontSize: 11, fontWeight: '600', marginTop: 4 },
  priceValue: { color: '#1768A5', fontSize: 12, fontWeight: '800', marginTop: 4 },
  metaDivider: { width: 1, height: 29, backgroundColor: '#E8EEF3', marginHorizontal: 15 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 12 },
  secondaryAction: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#EDF5FB',
  },
  secondaryActionText: { color: '#1768A5', fontSize: 10, fontWeight: '700', marginLeft: 5 },
  confirmAction: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#16805E',
  },
  assignAction: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#1768A5',
  },
  primaryActionText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', marginLeft: 5 },
  cancelAction: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: '#FFF0EE',
  },
  cancelActionText: { color: '#B54745', fontSize: 10, fontWeight: '700' },
  loadingState: { minHeight: 260, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#8190A0', fontSize: 12, marginTop: 10 },
  emptyState: { minHeight: 250, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF1F6',
  },
  emptyTitle: { color: '#304A61', fontSize: 14, fontWeight: '700', marginTop: 12 },
  emptyText: { color: '#8998A6', fontSize: 11, marginTop: 5, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(17, 35, 52, 0.48)',
  },
  detailModal: {
    width: '100%',
    maxWidth: 760,
    maxHeight: '90%',
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
    borderColor: '#EDF1F5',
  },
  modalHeading: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  modalIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  shipperIcon: { backgroundColor: '#E8F7F1' },
  modalHeadingCopy: { flex: 1, marginLeft: 10 },
  modalTitle: { color: '#203A52', fontSize: 16, fontWeight: '800' },
  modalSubtitle: { color: '#8291A1', fontSize: 10, marginTop: 4 },
  detailScroll: { padding: 18 },
  detailSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 13,
    backgroundColor: '#F5F8FA',
  },
  detailLabel: { color: '#8291A1', fontSize: 9 },
  detailValue: { color: '#405A70', fontSize: 12, fontWeight: '700', marginTop: 4 },
  detailPriceBox: { alignItems: 'flex-end' },
  detailPrice: { color: '#1768A5', fontSize: 13, fontWeight: '800', marginTop: 4 },
  peopleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 13 },
  personCard: {
    flex: 1,
    minWidth: 230,
    padding: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E9EFF4',
  },
  personHeading: { color: '#6990AD', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  personName: { color: '#304A61', fontSize: 12, fontWeight: '700', marginTop: 9 },
  personInfo: { color: '#728496', fontSize: 10, lineHeight: 15, marginTop: 5 },
  photoSection: { marginTop: 17 },
  detailSectionTitle: { color: '#344E65', fontSize: 11, fontWeight: '700', marginBottom: 9 },
  packagePhoto: { width: 104, height: 104, borderRadius: 12, marginRight: 9, backgroundColor: '#EEF2F5' },
  deliveryProofPhoto: { width: 240, height: 160, borderRadius: 12, backgroundColor: '#EEF2F5' },
  proofTimestamp: { color: '#8998A6', fontSize: 10, marginTop: 6 },
  shipperModal: { maxWidth: 540 },
  shipperList: { maxHeight: 420, paddingHorizontal: 16, paddingBottom: 12 },
  shipperRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderColor: '#EDF1F5',
  },
  shipperAvatar: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F7F1',
  },
  shipperIdentity: { flex: 1, marginHorizontal: 10 },
  shipperName: { color: '#334C62', fontSize: 12, fontWeight: '700' },
  shipperEmail: { color: '#8594A2', fontSize: 10, marginTop: 4 },
  confirmModal: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  cancelIcon: {
    width: 49,
    height: 49,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#FFF0EE',
    marginBottom: 14,
  },
  confirmText: { color: '#78899A', fontSize: 11, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  confirmActions: { flexDirection: 'row', gap: 9, marginTop: 20 },
  keepButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 10,
    backgroundColor: '#F1F4F7',
  },
  keepButtonText: { color: '#637688', fontSize: 10, fontWeight: '700' },
  deleteButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 10,
    backgroundColor: '#C24B47',
  },
  deleteButtonText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
});

export default AdminOrdersWeb;
