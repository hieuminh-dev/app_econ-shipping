import React from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import AdminMenu from './AdminMenu';
import AdminDashboard from './AdminDashboard';
import AdminOrders from './AdminOrders';
import AdminReports from './AdminReports';
import AdminOrdersWeb from './AdminOrdersWeb';
import AdminReportsWeb from './AdminReportsWeb';

const Tab = createBottomTabNavigator();

const AdminLayout = () => {
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 960;
  const OrdersScreen = Platform.OS === 'web' ? AdminOrdersWeb : AdminOrders;
  const ReportsScreen = Platform.OS === 'web' ? AdminReportsWeb : AdminReports;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarPosition: isDesktopWeb ? 'left' : 'bottom',
        tabBarLabelPosition: isDesktopWeb ? 'beside-icon' : 'below-icon',
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case 'Dashboard':
              iconName = focused ? 'home' : 'home-outline';
              break;
            case 'Users':
              iconName = focused ? 'people' : 'people-outline';
              break;
            case 'Orders':
              iconName = focused ? 'cart' : 'cart-outline';
              break;
            case 'Reports':
              iconName = focused ? 'bar-chart' : 'bar-chart-outline';
              break;
            default:
              iconName = 'home-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#1768A5',
        tabBarInactiveTintColor: '#8190A0',
        tabBarActiveBackgroundColor: isDesktopWeb ? '#EAF3FB' : undefined,
        tabBarLabelStyle: isDesktopWeb ? styles.desktopTabLabel : styles.tabLabel,
        tabBarItemStyle: isDesktopWeb ? styles.desktopTabItem : undefined,
        tabBarStyle: isDesktopWeb ? styles.desktopSidebar : styles.tabBar,
        headerShown: false,
      })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={AdminMenu}
        options={{
          title: 'Tổng quan'
        }}
      />
      <Tab.Screen 
        name="Users" 
        component={AdminDashboard}
        options={{
          title: 'Người dùng'
        }}
      />
      <Tab.Screen 
        name="Orders" 
        component={OrdersScreen}
        options={{
          title: 'Đơn hàng',
        }}
      />
      <Tab.Screen 
        name="Reports" 
        component={ReportsScreen}
        options={{
          title: 'Thống kê'
        }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E7EDF3',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    elevation: 12,
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },
  desktopSidebar: {
    width: 248,
    paddingHorizontal: 12,
    paddingTop: 24,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRightColor: '#E5ECF2',
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  desktopTabItem: {
    height: 50,
    justifyContent: 'flex-start',
    borderRadius: 12,
    marginBottom: 5,
    paddingHorizontal: 13,
  },
  desktopTabLabel: {
    flex: 1,
    textAlign: 'left',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 10,
  },
});

export default AdminLayout;
