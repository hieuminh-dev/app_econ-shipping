import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { User } from '../../../services/admin.service';

type RoleFilter = 'all' | 'customer' | 'shipper' | 'admin';

interface AdminUsersWebProps {
  users: User[];
  loading: boolean;
  refreshing: boolean;
  modalVisible: boolean;
  selectedUser: User | null;
  newRole: string;
  error?: string;
  onRefresh: () => void;
  onUpdateRole: () => void;
  onDeleteUser: (email: string) => void;
  onOpenEditModal: (user: User) => void;
  setModalVisible: (visible: boolean) => void;
  setNewRole: (role: string) => void;
}

const roleLabels: Record<string, string> = {
  admin: 'Quản trị viên',
  shipper: 'Shipper',
  customer: 'Khách hàng',
};

const roleColors: Record<string, { text: string; background: string }> = {
  admin: { text: '#B54745', background: '#FFF0EF' },
  shipper: { text: '#167A5B', background: '#E8F7F1' },
  customer: { text: '#2865B6', background: '#EAF2FF' },
};

const summaryBackgrounds: Record<string, string> = {
  blue: '#EAF2FF',
  violet: '#F0ECFF',
  green: '#E8F7F1',
  orange: '#FFF2E5',
};

const AdminUsersWeb: React.FC<AdminUsersWebProps> = ({
  users,
  loading,
  refreshing,
  modalVisible,
  selectedUser,
  newRole,
  error,
  onRefresh,
  onUpdateRole,
  onDeleteUser,
  onOpenEditModal,
  setModalVisible,
  setNewRole,
}) => {
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const isDesktop = width >= 960;
  const columns = width >= 1440 ? 3 : width >= 960 ? 2 : 1;

  const roleCounts = useMemo(() => ({
    all: users.length,
    customer: users.filter((user) => (user.role || 'customer') === 'customer').length,
    shipper: users.filter((user) => user.role === 'shipper').length,
    admin: users.filter((user) => user.role === 'admin').length,
  }), [users]);

  const filteredUsers = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');
    return users.filter((user) => {
      const matchesRole = roleFilter === 'all' || (user.role || 'customer') === roleFilter;
      const searchableText = `${user.userName} ${user.email} ${user.phone || ''} ${user.address || ''}`
        .toLocaleLowerCase('vi');
      return matchesRole && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [users, query, roleFilter]);

  const renderUser = ({ item }: { item: User }) => {
    const role = item.role || 'customer';
    const palette = roleColors[role] || roleColors.customer;
    const initials = item.userName
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0])
      .join('')
      .toLocaleUpperCase('vi');

    return (
      <View style={[styles.userCard, !isDesktop && styles.mobileUserCard]}>
        <View style={styles.userCardTop}>
          <View style={[styles.avatar, { backgroundColor: palette.background }]}>
            <Text style={[styles.avatarText, { color: palette.text }]}>{initials || 'U'}</Text>
          </View>
          <View style={styles.userIdentity}>
            <Text style={styles.userName} numberOfLines={1}>{item.userName}</Text>
            <Text style={styles.userEmail} numberOfLines={1}>{item.email}</Text>
          </View>
          <View style={[styles.roleBadge, { backgroundColor: palette.background }]}>
            <Text style={[styles.roleBadgeText, { color: palette.text }]}>
              {roleLabels[role] || role}
            </Text>
          </View>
        </View>

        <View style={styles.userDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="call-outline" size={15} color="#7B8D9F" />
            <Text style={styles.detailText} numberOfLines={1}>
              {item.phone || 'Chưa cập nhật số điện thoại'}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={15} color="#7B8D9F" />
            <Text style={styles.detailText} numberOfLines={1}>
              {item.address || 'Chưa cập nhật địa chỉ'}
            </Text>
          </View>
        </View>

        <View style={styles.userCardFooter}>
          <View style={styles.accountStatus}>
            <View style={[styles.statusDot, item.status === 'active' && styles.activeDot]} />
            <Text style={styles.accountStatusText}>
              {item.status === 'active' ? 'Đang hoạt động' : item.status || 'Trạng thái chưa rõ'}
            </Text>
          </View>
          <View style={styles.userActions}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Sửa vai trò ${item.userName}`}
              style={styles.iconButton}
              onPress={() => onOpenEditModal(item)}
            >
              <Ionicons name="create-outline" size={18} color="#1768A5" />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Xóa ${item.userName}`}
              style={[styles.iconButton, styles.deleteIconButton]}
              onPress={() => setUserToDelete(item)}
            >
              <Ionicons name="trash-outline" size={18} color="#C24B47" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const roleOptions: { value: RoleFilter; label: string }[] = [
    { value: 'all', label: 'Tất cả' },
    { value: 'customer', label: 'Khách hàng' },
    { value: 'shipper', label: 'Shipper' },
    { value: 'admin', label: 'Quản trị viên' },
  ];

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      <StatusBar style="dark" />
      <View style={[styles.pageHeader, !isDesktop && styles.mobilePageHeader]}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>TÀI KHOẢN & PHÂN QUYỀN</Text>
          <Text style={[styles.pageTitle, !isDesktop && styles.mobilePageTitle]}>Quản lý người dùng</Text>
          <Text style={styles.pageSubtitle}>Theo dõi hồ sơ và quyền truy cập trên toàn hệ thống.</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.refreshButton, refreshing && styles.refreshingButton]}
          onPress={onRefresh}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color="#1768A5" />
          ) : (
            <Ionicons name="refresh-outline" size={19} color="#1768A5" />
          )}
          {isDesktop && <Text style={styles.refreshLabel}>Làm mới</Text>}
        </TouchableOpacity>
      </View>

      <View style={[styles.content, !isDesktop && styles.mobileContent]}>
        <View style={styles.summaryRow}>
          {[
            { label: 'Tổng tài khoản', count: roleCounts.all, icon: 'people-outline' as const, tone: 'blue' },
            { label: 'Khách hàng', count: roleCounts.customer, icon: 'person-outline' as const, tone: 'violet' },
            { label: 'Shipper', count: roleCounts.shipper, icon: 'bicycle-outline' as const, tone: 'green' },
            { label: 'Quản trị viên', count: roleCounts.admin, icon: 'shield-checkmark-outline' as const, tone: 'orange' },
          ].map((stat) => (
            <View key={stat.label} style={styles.summaryCard}>
              <View style={[styles.summaryIcon, { backgroundColor: summaryBackgrounds[stat.tone] }]}>
                <Ionicons name={stat.icon} size={19} color={stat.tone === 'green' ? '#16805E' : stat.tone === 'orange' ? '#C27A2E' : stat.tone === 'violet' ? '#7356C8' : '#2865B6'} />
              </View>
              <View>
                <Text style={styles.summaryCount}>{stat.count}</Text>
                <Text style={styles.summaryLabel}>{stat.label}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.directoryCard}>
          <View style={[styles.toolbar, !isDesktop && styles.mobileToolbar]}>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color="#8192A2" />
              <TextInput
                accessibilityLabel="Tìm người dùng"
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Tìm theo tên, email, số điện thoại..."
                placeholderTextColor="#9AA8B5"
              />
              {query ? (
                <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Xóa nội dung tìm kiếm">
                  <Ionicons name="close-circle" size={18} color="#9AA8B5" />
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.filterList}>
              {roleOptions.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  accessibilityRole="button"
                  style={[styles.filterButton, roleFilter === option.value && styles.activeFilterButton]}
                  onPress={() => setRoleFilter(option.value)}
                >
                  <Text style={[styles.filterText, roleFilter === option.value && styles.activeFilterText]}>
                    {option.label}
                  </Text>
                  <Text style={[styles.filterCount, roleFilter === option.value && styles.activeFilterText]}>
                    {roleCounts[option.value]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={18} color="#B54745" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {loading && !refreshing ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color="#1768A5" />
              <Text style={styles.loadingText}>Đang tải danh sách tài khoản...</Text>
            </View>
          ) : (
            <FlatList
              key={`users-${columns}`}
              data={filteredUsers}
              renderItem={renderUser}
              keyExtractor={(item) => item.email}
              numColumns={columns}
              columnWrapperStyle={columns > 1 ? styles.cardRow : undefined}
              contentContainerStyle={styles.listContent}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1768A5" />}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <View style={styles.emptyIcon}>
                    <Ionicons name="people-outline" size={25} color="#7890A4" />
                  </View>
                  <Text style={styles.emptyTitle}>Không tìm thấy tài khoản</Text>
                  <Text style={styles.emptyDescription}>Thử thay đổi từ khóa hoặc bộ lọc vai trò.</Text>
                </View>
              }
            />
          )}
        </View>
      </View>

      <Modal transparent animationType="fade" visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeading}>
              <View style={styles.modalIcon}>
                <Ionicons name="person-circle-outline" size={22} color="#1768A5" />
              </View>
              <View style={styles.modalHeadingCopy}>
                <Text style={styles.modalTitle}>Cập nhật vai trò</Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>{selectedUser?.email}</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} accessibilityLabel="Đóng">
                <Ionicons name="close" size={22} color="#7D8D9C" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Chọn quyền truy cập</Text>
            {(['customer', 'shipper', 'admin'] as const).map((role) => (
              <TouchableOpacity
                key={role}
                style={[styles.roleOption, newRole === role && styles.selectedRoleOption]}
                onPress={() => setNewRole(role)}
              >
                <View style={[styles.roleOptionIcon, { backgroundColor: roleColors[role].background }]}>
                  <Ionicons
                    name={role === 'admin' ? 'shield-checkmark-outline' : role === 'shipper' ? 'bicycle-outline' : 'person-outline'}
                    size={18}
                    color={roleColors[role].text}
                  />
                </View>
                <Text style={styles.roleOptionText}>{roleLabels[role]}</Text>
                <Ionicons
                  name={newRole === role ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={newRole === role ? '#1768A5' : '#B4C0CA'}
                />
              </TouchableOpacity>
            ))}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelButtonText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryButton} onPress={onUpdateRole}>
                <Text style={styles.primaryButtonText}>Lưu thay đổi</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(userToDelete)} onRequestClose={() => setUserToDelete(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.confirmCard}>
            <View style={styles.deletePromptIcon}>
              <Ionicons name="trash-outline" size={22} color="#C24B47" />
            </View>
            <Text style={styles.modalTitle}>Xóa tài khoản?</Text>
            <Text style={styles.confirmText}>
              Bạn có chắc muốn xóa tài khoản {userToDelete?.userName}? Thao tác này không thể hoàn tác.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setUserToDelete(null)}>
                <Text style={styles.cancelButtonText}>Giữ lại</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => {
                  if (userToDelete) onDeleteUser(userToDelete.email);
                  setUserToDelete(null);
                }}
              >
                <Text style={styles.primaryButtonText}>Xóa tài khoản</Text>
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
  headingCopy: {
    flex: 1,
  },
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
  mobilePageTitle: {
    fontSize: 20,
  },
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
  refreshingButton: {
    opacity: 0.7,
  },
  refreshLabel: {
    color: '#1768A5',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 7,
  },
  content: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 22,
  },
  mobileContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 18,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 18,
  },
  summaryCard: {
    flex: 1,
    minWidth: 155,
    minHeight: 82,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9EFF4',
  },
  summaryIcon: {
    width: 41,
    height: 41,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  summaryblue: { backgroundColor: '#EAF2FF' },
  summaryviolet: { backgroundColor: '#F0ECFF' },
  summarygreen: { backgroundColor: '#E8F7F1' },
  summaryorange: { backgroundColor: '#FFF2E5' },
  summaryCount: {
    color: '#1D344A',
    fontSize: 20,
    fontWeight: '800',
  },
  summaryLabel: {
    color: '#8190A0',
    fontSize: 10,
    marginTop: 2,
  },
  directoryCard: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7EDF3',
  },
  toolbar: {
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#EDF1F5',
  },
  mobileToolbar: {
    gap: 12,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E3EAF0',
    borderRadius: 12,
    backgroundColor: '#FAFCFD',
  },
  searchInput: {
    flex: 1,
    color: '#243B53',
    fontSize: 12,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },
  filterList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 13,
  },
  filterButton: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: '#F4F7FA',
  },
  activeFilterButton: {
    backgroundColor: '#EAF3FB',
  },
  filterText: {
    color: '#66798B',
    fontSize: 11,
    fontWeight: '600',
  },
  activeFilterText: {
    color: '#1768A5',
  },
  filterCount: {
    color: '#8C9AA8',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 6,
  },
  listContent: {
    padding: 14,
    paddingBottom: 22,
    flexGrow: 1,
  },
  cardRow: {
    justifyContent: 'space-between',
  },
  userCard: {
    flex: 1,
    minWidth: 0,
    margin: 6,
    padding: 15,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7EDF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 6,
    elevation: 1,
  },
  mobileUserCard: {
    width: '100%',
    flex: 1,
    marginHorizontal: 0,
  },
  userCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
  },
  userIdentity: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
    marginRight: 5,
  },
  userName: {
    color: '#243B53',
    fontSize: 13,
    fontWeight: '700',
  },
  userEmail: {
    color: '#8291A1',
    fontSize: 10,
    marginTop: 3,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roleBadgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  userDetails: {
    marginTop: 13,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EFF3F6',
    gap: 7,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailText: {
    flex: 1,
    color: '#708294',
    fontSize: 10,
    marginLeft: 7,
  },
  userCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
  },
  accountStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountStatusText: { color: '#758697', fontSize: 10 },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#C4CED6',
    marginRight: 6,
  },
  activeDot: {
    backgroundColor: '#20A678',
  },
  userActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconButton: {
    width: 31,
    height: 31,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  deleteIconButton: {
    backgroundColor: '#FFF0EE',
  },
  loadingState: {
    minHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#8190A0',
    fontSize: 12,
    marginTop: 10,
  },
  emptyState: {
    flex: 1,
    minHeight: 250,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 25,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EDF3F7',
  },
  emptyTitle: {
    color: '#304A61',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyDescription: {
    color: '#8998A6',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 5,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 15,
    marginBottom: 0,
    padding: 11,
    borderRadius: 11,
    backgroundColor: '#FFF0EE',
  },
  errorText: {
    flex: 1,
    color: '#A63D39',
    fontSize: 11,
    marginLeft: 8,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    backgroundColor: 'rgba(17, 35, 52, 0.45)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    padding: 22,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    shadowColor: '#163B59',
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 8,
  },
  modalHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 23,
  },
  modalIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  modalHeadingCopy: {
    flex: 1,
    marginLeft: 11,
    marginRight: 8,
  },
  modalTitle: {
    color: '#1F3B54',
    fontSize: 17,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#8190A0',
    fontSize: 11,
    marginTop: 4,
  },
  modalLabel: {
    color: '#52687C',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 9,
  },
  roleOption: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    marginBottom: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EEF3',
  },
  selectedRoleOption: {
    backgroundColor: '#F5FAFE',
    borderColor: '#A9CDE7',
  },
  roleOptionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleOptionText: {
    flex: 1,
    color: '#364F65',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 9,
    marginTop: 17,
  },
  cancelButton: {
    minHeight: 41,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 11,
    backgroundColor: '#F1F4F7',
  },
  cancelButtonText: {
    color: '#637688',
    fontSize: 11,
    fontWeight: '700',
  },
  primaryButton: {
    minHeight: 41,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 17,
    borderRadius: 11,
    backgroundColor: '#1768A5',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  confirmCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  deletePromptIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF0EE',
    marginBottom: 14,
  },
  confirmText: {
    color: '#78899A',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  deleteButton: {
    minHeight: 41,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 11,
    backgroundColor: '#C24B47',
  },
});

export default AdminUsersWeb;
