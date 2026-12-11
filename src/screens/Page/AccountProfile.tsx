import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import {
  AccountProfile as AccountProfileData,
  getAccountProfile,
  updateAccountProfile,
} from '../../services/user.service';
import { logout } from '../../services/auth.service';

type AccountRole = AccountProfileData['role'];

interface AccountProfileProps {
  route: {
    params?: {
      role?: AccountRole;
    };
  };
}

interface ProfileFieldProps {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  onChangeText?: (value: string) => void;
  placeholder: string;
  editable?: boolean;
  keyboardType?: 'default' | 'phone-pad' | 'email-address';
  multiline?: boolean;
}

interface AccountActionItem {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  tint: string;
  background: string;
}

const AccountAction: React.FC<{
  item: AccountActionItem;
  width: string;
  onPress: () => void;
}> = ({ item, width, onPress }) => (
  <TouchableOpacity
    accessibilityRole="button"
    style={[styles.actionCard, { width }]}
    onPress={onPress}
  >
    <View style={[styles.actionIcon, { backgroundColor: item.background }]}>
      <Ionicons name={item.icon} size={21} color={item.tint} />
    </View>
    <View style={styles.actionCopy}>
      <Text style={styles.actionTitle}>{item.title}</Text>
      <Text style={styles.actionDescription}>{item.description}</Text>
    </View>
    <Ionicons name="chevron-forward" size={17} color="#A1AFBB" />
  </TouchableOpacity>
);

const ProfileField: React.FC<ProfileFieldProps> = ({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  editable = true,
  keyboardType = 'default',
  multiline = false,
}) => (
  <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={[styles.inputWrap, !editable && styles.readOnlyInput, multiline && styles.multilineWrap]}>
      <Ionicons name={icon} size={19} color={editable ? '#4380AE' : '#91A0AE'} />
      <TextInput
        accessibilityLabel={label}
        style={[styles.input, multiline && styles.multilineInput]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#A0ACB8"
        editable={editable}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
      {!editable && <Ionicons name="lock-closed-outline" size={15} color="#9AA8B5" />}
    </View>
  </View>
);

const AccountProfile: React.FC<AccountProfileProps> = ({ route }) => {
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const role: AccountRole = route.params?.role === 'shipper' ? 'shipper' : 'customer';
  const isShipper = role === 'shipper';
  const [profile, setProfile] = useState<AccountProfileData | null>(null);
  const [userName, setUserName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackIsError, setFeedbackIsError] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setFeedback('');
    try {
      const result = await getAccountProfile(role);
      setProfile(result);
      setUserName(result.userName || '');
      setPhone(result.phone || '');
      setAddress(result.address || '');
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Không thể tải thông tin tài khoản');
      setFeedbackIsError(true);
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async () => {
    if (userName.trim().length < 2) {
      setFeedback('Tên hiển thị cần có ít nhất 2 ký tự.');
      setFeedbackIsError(true);
      return;
    }

    setSaving(true);
    setFeedback('');
    try {
      const updatedProfile = await updateAccountProfile(role, {
        userName,
        phone,
        address,
      });
      setProfile(updatedProfile);
      setUserName(updatedProfile.userName);
      setPhone(updatedProfile.phone || '');
      setAddress(updatedProfile.address || '');
      setFeedback('Thông tin tài khoản đã được cập nhật.');
      setFeedbackIsError(false);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Không thể cập nhật thông tin tài khoản');
      setFeedbackIsError(true);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản?', [
      { text: 'Ở lại', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
            navigation.reset({
              index: 0,
              routes: [{ name: 'Login' }],
            });
          } catch (error) {
            Alert.alert(
              'Không thể đăng xuất',
              error instanceof Error ? error.message : 'Vui lòng thử lại.'
            );
          }
        },
      },
    ]);
  };

  const accountActions: AccountActionItem[] = isShipper
    ? [
        {
          title: 'Tìm kiếm địa điểm',
          description: 'Tra cứu điểm đến và địa chỉ',
          icon: 'map-outline',
          route: 'LocationSearch',
          tint: '#3979B8',
          background: '#EAF3FB',
        },
        {
          title: 'Đơn giao hàng',
          description: 'Quay lại bảng điều khiển shipper',
          icon: 'bicycle-outline',
          route: 'ShipperDashboard',
          tint: '#16805E',
          background: '#E8F7F1',
        },
        {
          title: 'Trợ giúp & hỗ trợ',
          description: 'Liên hệ khi cần hỗ trợ',
          icon: 'help-circle-outline',
          route: 'Support',
          tint: '#8065C7',
          background: '#F0ECFF',
        },
      ]
    : [
        {
          title: 'Đơn hàng của tôi',
          description: 'Theo dõi lịch sử và trạng thái đơn',
          icon: 'cube-outline',
          route: 'OrderHistory',
          tint: '#3979B8',
          background: '#EAF3FB',
        },
        {
          title: 'Trợ lý đơn hàng',
          description: 'Hỏi nhanh về đơn hàng của bạn',
          icon: 'sparkles-outline',
          route: 'OrderAssistant',
          tint: '#8065C7',
          background: '#F0ECFF',
        },
        {
          title: 'Trợ giúp & hỗ trợ',
          description: 'Tìm câu trả lời hoặc liên hệ hỗ trợ',
          icon: 'help-circle-outline',
          route: 'Support',
          tint: '#16805E',
          background: '#E8F7F1',
        },
      ];

  const contentWidth = Math.min(width - 32, 680);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={21} color="#183B5B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tài khoản của tôi</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { width: contentWidth, alignSelf: 'center' }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Ionicons name={isShipper ? 'bicycle' : 'person'} size={34} color="#FFFFFF" />
          </View>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>HỒ SƠ CÁ NHÂN</Text>
            <Text style={styles.heroName} numberOfLines={1}>
              {profile?.userName || (isShipper ? 'Shipper' : 'Khách hàng')}
            </Text>
            <View style={styles.roleBadge}>
              <View style={styles.onlineDot} />
              <Text style={styles.roleText}>{isShipper ? 'Đối tác giao hàng' : 'Tài khoản khách hàng'}</Text>
            </View>
          </View>
          <Ionicons name="shield-checkmark" size={24} color="#D9EEFF" />
        </View>

        <View style={styles.accountOverview}>
          <View style={styles.overviewIcon}>
            <Ionicons name="sparkles" size={18} color="#1768A5" />
          </View>
          <View style={styles.overviewCopy}>
            <Text style={styles.overviewTitle}>Chào mừng đến với SFlash</Text>
            <Text style={styles.overviewSubtitle}>
              Quản lý hồ sơ và các tiện ích tài khoản ngay tại đây.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeading}>
            <View style={styles.sectionIcon}>
              <Ionicons name="person-circle-outline" size={21} color="#1768A5" />
            </View>
            <View style={styles.cardHeadingCopy}>
              <Text style={styles.cardTitle}>Thông tin cá nhân</Text>
              <Text style={styles.cardSubtitle}>Cập nhật thông tin liên hệ của bạn</Text>
            </View>
          </View>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color="#1768A5" />
              <Text style={styles.loadingText}>Đang tải hồ sơ...</Text>
            </View>
          ) : profile ? (
            <>
              <ProfileField
                label="Tên hiển thị"
                icon="person-outline"
                value={userName}
                onChangeText={setUserName}
                placeholder="Nhập họ và tên"
              />
              <ProfileField
                label="Email đăng nhập"
                icon="mail-outline"
                value={profile.email}
                placeholder="Email"
                editable={false}
                keyboardType="email-address"
              />
              <ProfileField
                label="Số điện thoại"
                icon="call-outline"
                value={phone}
                onChangeText={setPhone}
                placeholder="Thêm số điện thoại"
                keyboardType="phone-pad"
              />
              <ProfileField
                label="Địa chỉ"
                icon="location-outline"
                value={address}
                onChangeText={setAddress}
                placeholder="Thêm địa chỉ liên hệ"
                multiline
              />

              {feedback ? (
                <View style={[styles.feedback, feedbackIsError && styles.feedbackError]}>
                  <Ionicons
                    name={feedbackIsError ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                    size={18}
                    color={feedbackIsError ? '#C2413B' : '#16805E'}
                  />
                  <Text style={[styles.feedbackText, feedbackIsError && styles.feedbackErrorText]}>
                    {feedback}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={19} color="#FFFFFF" />
                    <Text style={styles.saveButtonText}>Lưu thay đổi</Text>
                  </>
                )}
              </TouchableOpacity>
              <Text style={styles.privacyNote}>
                Email được dùng để đăng nhập và không thể thay đổi tại đây.
              </Text>
            </>
          ) : (
            <View style={styles.loadError}>
              <Ionicons name="cloud-offline-outline" size={30} color="#9AA8B5" />
              <Text style={styles.loadErrorText}>{feedback || 'Không thể tải thông tin tài khoản.'}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={loadProfile}>
                <Text style={styles.retryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.quickLinks}>
          <View style={styles.quickLinksHeading}>
            <View>
              <Text style={styles.quickLinksTitle}>Tiện ích tài khoản</Text>
              <Text style={styles.quickLinksSubtitle}>Lối tắt dành riêng cho bạn</Text>
            </View>
            <View style={styles.quickLinksBadge}>
              <Ionicons name="grid-outline" size={16} color="#1768A5" />
            </View>
          </View>
          <View style={styles.actionGrid}>
            {accountActions.map((item) => (
              <AccountAction
                key={item.route}
                item={item}
                width={width >= 520 ? '48.5%' : '100%'}
                onPress={() => navigation.navigate(item.route)}
              />
            ))}
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <View style={styles.logoutIcon}>
            <Ionicons name="log-out-outline" size={19} color="#C64F4B" />
          </View>
          <View style={styles.logoutCopy}>
            <Text style={styles.logoutTitle}>Đăng xuất</Text>
            <Text style={styles.logoutSubtitle}>Thoát khỏi tài khoản trên thiết bị này</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color="#C98B88" />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F3F7FB',
  },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E4EBF1',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F6FA',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#1C344B',
    fontSize: 16,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 38,
  },
  content: {
    paddingTop: 18,
    paddingBottom: 30,
  },
  hero: {
    minHeight: 128,
    borderRadius: 22,
    padding: 18,
    backgroundColor: '#1768A5',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  accountOverview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginBottom: 16,
    borderRadius: 17,
    backgroundColor: '#EAF3FB',
    borderWidth: 1,
    borderColor: '#DDEBF6',
  },
  overviewIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  overviewCopy: { flex: 1, marginLeft: 11 },
  overviewTitle: { color: '#29435A', fontSize: 12, fontWeight: '800' },
  overviewSubtitle: { color: '#71869A', fontSize: 10, lineHeight: 15, marginTop: 3 },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  heroCopy: {
    flex: 1,
    marginHorizontal: 13,
  },
  heroEyebrow: {
    color: '#C8E4FA',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heroName: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginTop: 4,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#70E1B1',
    marginRight: 6,
  },
  roleText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  card: {
    padding: 18,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAF0F5',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 2,
  },
  cardHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  cardHeadingCopy: {
    marginLeft: 11,
  },
  cardTitle: {
    color: '#213B53',
    fontSize: 16,
    fontWeight: '700',
  },
  cardSubtitle: {
    color: '#8997A5',
    fontSize: 11,
    marginTop: 3,
  },
  quickLinks: {
    padding: 17,
    marginTop: 16,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAF0F5',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 2,
  },
  quickLinksHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  quickLinksTitle: { color: '#213B53', fontSize: 15, fontWeight: '800' },
  quickLinksSubtitle: { color: '#8997A5', fontSize: 10, marginTop: 4 },
  quickLinksBadge: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FB',
  },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 },
  actionCard: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF2F6',
  },
  actionIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  actionCopy: { flex: 1 },
  actionTitle: { color: '#304A61', fontSize: 11, fontWeight: '700' },
  actionDescription: { color: '#8998A6', fontSize: 9, lineHeight: 13, marginTop: 4 },
  logoutButton: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    marginTop: 16,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3DEDD',
  },
  logoutIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: '#FFF0EE',
  },
  logoutCopy: { flex: 1, marginLeft: 11 },
  logoutTitle: { color: '#B54745', fontSize: 12, fontWeight: '800' },
  logoutSubtitle: { color: '#9A8988', fontSize: 10, marginTop: 3 },
  field: {
    marginBottom: 15,
  },
  fieldLabel: {
    color: '#52687C',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 7,
  },
  inputWrap: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E2EAF1',
    backgroundColor: '#FFFFFF',
  },
  readOnlyInput: {
    backgroundColor: '#F5F7F9',
  },
  multilineWrap: {
    minHeight: 88,
    alignItems: 'flex-start',
    paddingTop: 13,
  },
  input: {
    flex: 1,
    color: '#243B53',
    fontSize: 14,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  multilineInput: {
    minHeight: 58,
  },
  loading: {
    minHeight: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#8291A1',
    marginTop: 11,
    fontSize: 13,
  },
  feedback: {
    padding: 11,
    marginBottom: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E9F8F1',
  },
  feedbackError: {
    backgroundColor: '#FFF0EE',
  },
  feedbackText: {
    flex: 1,
    color: '#167654',
    fontSize: 12,
    marginLeft: 8,
  },
  feedbackErrorText: {
    color: '#B53C36',
  },
  saveButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#1768A5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginLeft: 7,
  },
  privacyNote: {
    color: '#8B99A7',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 12,
  },
  loadError: {
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
  },
  loadErrorText: {
    color: '#6E7F8F',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
  },
  retryButton: {
    marginTop: 13,
    paddingHorizontal: 17,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#EAF3FB',
  },
  retryText: {
    color: '#1768A5',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default AccountProfile;
