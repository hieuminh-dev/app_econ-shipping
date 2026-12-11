import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { login, logout } from '../../services/auth.service';

const AdminWebLogin = () => {
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError('Vui lòng nhập tên tài khoản và mật khẩu.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const response = await login(username.trim(), password);
      if (response.user?.role !== 'admin') {
        await logout();
        setError('Tài khoản này không có quyền truy cập trang quản trị.');
        return;
      }
      navigation.reset({
        index: 0,
        routes: [{ name: 'AdminWorkspace' }],
      });
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <View style={[styles.shell, isDesktop && styles.desktopShell]}>
        <View style={[styles.brandPanel, isDesktop && styles.desktopBrandPanel]}>
          <View style={styles.brandMark}>
            <Ionicons name="flash" size={25} color="#FFFFFF" />
          </View>
          <Text style={styles.brandEyebrow}>SFLASH DELIVERY</Text>
          <Text style={styles.brandTitle}>Vận hành thông minh,{'\n'}giao hàng an tâm.</Text>
          <Text style={styles.brandDescription}>
            Không gian quản trị tập trung cho người dùng, đơn hàng và hiệu suất vận chuyển.
          </Text>
          <View style={styles.featureList}>
            <View style={styles.featureRow}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#BEE4FF" />
              <Text style={styles.featureText}>Quyền truy cập quản trị an toàn</Text>
            </View>
            <View style={styles.featureRow}>
              <Ionicons name="phone-portrait-outline" size={18} color="#BEE4FF" />
              <Text style={styles.featureText}>Đồng bộ trải nghiệm web và di động</Text>
            </View>
          </View>
          <View style={styles.brandFooter}>
            <View style={styles.onlineDot} />
            <Text style={styles.brandFooterText}>Hệ thống quản lý SFlash</Text>
          </View>
        </View>

        <View style={styles.formPanel}>
          <View style={styles.mobileMark}>
            <Ionicons name="flash" size={21} color="#FFFFFF" />
          </View>
          <Text style={styles.formEyebrow}>CỔNG QUẢN TRỊ</Text>
          <Text style={styles.formTitle}>Chào mừng trở lại</Text>
          <Text style={styles.formDescription}>Đăng nhập bằng tài khoản quản trị viên của bạn.</Text>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Tên tài khoản</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={19} color="#71869A" />
              <TextInput
                accessibilityLabel="Tên tài khoản"
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="Nhập tên tài khoản"
                placeholderTextColor="#9AA8B5"
                autoCapitalize="none"
                autoComplete="username"
                onSubmitEditing={handleLogin}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Mật khẩu</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="lock-closed-outline" size={19} color="#71869A" />
              <TextInput
                accessibilityLabel="Mật khẩu"
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Nhập mật khẩu"
                placeholderTextColor="#9AA8B5"
                secureTextEntry
                autoComplete="current-password"
                onSubmitEditing={handleLogin}
              />
            </View>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={18} color="#B63835" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitText}>Đăng nhập quản trị</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>

          <View style={styles.securityNote}>
            <Ionicons name="lock-closed" size={14} color="#8294A5" />
            <Text style={styles.securityText}>Chỉ dành cho tài khoản có quyền quản trị.</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    minHeight: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
    backgroundColor: '#EFF4F8',
  },
  shell: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.12,
    shadowRadius: 38,
    elevation: 8,
  },
  desktopShell: {
    maxWidth: 1020,
    minHeight: 590,
    flexDirection: 'row',
  },
  brandPanel: {
    display: 'none',
  },
  desktopBrandPanel: {
    display: 'flex',
    width: '48%',
    padding: 42,
    backgroundColor: '#12395D',
    justifyContent: 'center',
  },
  brandMark: {
    width: 49,
    height: 49,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginBottom: 28,
  },
  brandEyebrow: {
    color: '#A8D9FA',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 31,
    lineHeight: 39,
    fontWeight: '800',
    marginTop: 12,
  },
  brandDescription: {
    color: '#D3E5F3',
    fontSize: 14,
    lineHeight: 22,
    marginTop: 13,
    maxWidth: 360,
  },
  featureList: {
    marginTop: 30,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  featureText: {
    color: '#E4F2FC',
    fontSize: 12,
    marginLeft: 10,
  },
  brandFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 32,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#62D5A5',
    marginRight: 8,
  },
  brandFooterText: {
    color: '#BFD9EC',
    fontSize: 11,
  },
  formPanel: {
    flex: 1,
    padding: 30,
    justifyContent: 'center',
  },
  mobileMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1768A5',
    marginBottom: 20,
  },
  formEyebrow: {
    color: '#1768A5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  formTitle: {
    color: '#183B5B',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 7,
  },
  formDescription: {
    color: '#8190A0',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 24,
  },
  field: {
    marginBottom: 17,
  },
  fieldLabel: {
    color: '#425B70',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 7,
  },
  inputWrap: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E1E9F0',
    backgroundColor: '#FBFCFD',
  },
  input: {
    flex: 1,
    color: '#243B53',
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 11,
    backgroundColor: '#FFF0EE',
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    color: '#A93631',
    fontSize: 12,
    lineHeight: 17,
    marginLeft: 8,
  },
  submitButton: {
    minHeight: 51,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: '#1768A5',
    marginTop: 5,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginRight: 8,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  securityText: {
    color: '#8294A5',
    fontSize: 11,
    marginLeft: 6,
  },
});

export default AdminWebLogin;
