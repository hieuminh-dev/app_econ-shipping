import React from 'react';
import { StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import AdminMenu from './AdminMenu';
import AdminDashboard from './AdminDashboard';
import AdminOrders from './AdminOrders';
import AdminReports from './AdminReports';

const Tab = createBottomTabNavigator();

const AdminLayout = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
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
        tabBarInactiveTintColor: '#8795A4',
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: styles.tabBar,
        headerShown: false,
      })}
    >
      <Tab.Screen 
        name="Dashboard" 
        component={AdminMenu}
        options={{
          title: 'Bảng điều khiển'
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
        component={AdminOrders}
        options={{
          title: 'Đơn hàng',
        }}
      />
      <Tab.Screen 
        name="Reports" 
        component={AdminReports}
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
});

export default AdminLayout;
