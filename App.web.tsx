import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { jwtDecode } from 'jwt-decode';
import AdminLayout from './src/screens/Page/Admin/AdminLayout';
import AdminWebLogin from './src/screens/auth/AdminWebLogin';
import { getAuthToken, removeAuthToken } from './src/config/auth.config';

const Stack = createNativeStackNavigator();

interface AdminTokenPayload {
  role?: string;
  exp?: number;
}

export default function App() {
  const [initialRouteName, setInitialRouteName] = useState<'Login' | 'AdminWorkspace' | null>(null);

  useEffect(() => {
    let active = true;

    const restoreAdminSession = async () => {
      let routeName: 'Login' | 'AdminWorkspace' = 'Login';
      try {
        const token = await getAuthToken();
        if (token) {
          try {
            const payload = jwtDecode<AdminTokenPayload>(token);
            if (
              payload.role === 'admin' &&
              typeof payload.exp === 'number' &&
              payload.exp * 1000 > Date.now()
            ) {
              routeName = 'AdminWorkspace';
            } else {
              await removeAuthToken();
            }
          } catch (error) {
            console.error('Unable to restore the admin session:', error);
            await removeAuthToken();
          }
        }
      } catch (error) {
        console.error('Unable to read the saved admin session:', error);
      }

      if (active) setInitialRouteName(routeName);
    };

    void restoreAdminSession();
    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaProvider>
      {initialRouteName ? (
        <NavigationContainer>
          <Stack.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login" component={AdminWebLogin} />
            <Stack.Screen name="AdminWorkspace" component={AdminLayout} />
          </Stack.Navigator>
        </NavigationContainer>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F6FB' }}>
          <ActivityIndicator size="large" color="#1768A5" />
          <Text style={{ marginTop: 12, color: '#65798D', fontSize: 13 }}>
            Đang khôi phục phiên quản trị...
          </Text>
        </View>
      )}
    </SafeAreaProvider>
  );
}
