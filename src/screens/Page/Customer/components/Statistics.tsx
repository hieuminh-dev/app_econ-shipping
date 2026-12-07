import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCustomerOrders } from '../../../../services/customer.service';
import { PieChart, BarChart } from 'react-native-chart-kit';

const { width } = Dimensions.get('window');

interface OrderStats {
  pending: number;
  completed: number;
  cancelled: number;
  total: number;
  monthlyOrders: {
    month: string;
    count: number;
  }[];
}

const Statistics = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [orderStats, setOrderStats] = useState<OrderStats>({
    pending: 0,
    completed: 0,
    cancelled: 0,
    total: 0,
    monthlyOrders: []
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      const orders = await getCustomerOrders();
      const monthlyOrders = Array.from({ length: 6 }, (_, index) => {
        const monthDate = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + index, 1);
        return {
          key: `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`,
          month: `T${monthDate.getMonth() + 1}`,
          count: 0,
        };
      });
      const monthCounts = new Map(monthlyOrders.map((month) => [month.key, month]));

      const counts = { pending: 0, completed: 0, cancelled: 0 };
      orders.forEach((order) => {
        const status = order.status?.trim().toLowerCase() || '';
        if (['pending', 'processing', 'chờ xác nhận', 'đã xác nhận', 'shipping', 'shipped', 'delivering', 'approved', 'đang giao', 'đang vận chuyển'].includes(status)) {
          counts.pending++;
        } else if (['delivered', 'completed', 'đã giao', 'hoàn thành'].includes(status)) {
          counts.completed++;
        } else if (['cancelled', 'canceled', 'đã hủy', 'đã huỷ'].includes(status)) {
          counts.cancelled++;
        }

        if (order.createdAt) {
          const createdAt = new Date(order.createdAt);
          if (!Number.isNaN(createdAt.getTime())) {
            const key = `${createdAt.getFullYear()}-${String(createdAt.getMonth() + 1).padStart(2, '0')}`;
            const month = monthCounts.get(key);
            if (month) month.count++;
          }
        }
      });

      setOrderStats({
        ...counts,
        total: orders.length,
        monthlyOrders: monthlyOrders.map(({ month, count }) => ({ month, count })),
      });
    } catch (error) {
      console.error('Error loading customer statistics:', error);
      Alert.alert('Lỗi', 'Không thể tải thống kê đơn hàng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData(true);
  };

  const chartConfig = {
    backgroundGradientFrom: '#fff',
    backgroundGradientTo: '#fff',
    color: (opacity = 1) => `rgba(59, 130, 246, ${opacity})`,
    strokeWidth: 2,
    barPercentage: 0.5,
    useShadowColorFromDataset: false,
    decimalPlaces: 0,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
  };

  const pieData = [
    {
      name: 'Đang xử lý',
      population: orderStats.pending,
      color: '#3B82F6',
      legendFontColor: '#7F7F7F',
      legendFontSize: 12
    },
    {
      name: 'Hoàn thành',
      population: orderStats.completed,
      color: '#10B981',
      legendFontColor: '#7F7F7F',
      legendFontSize: 12
    },
    {
      name: 'Đã hủy',
      population: orderStats.cancelled,
      color: '#EF4444',
      legendFontColor: '#7F7F7F',
      legendFontSize: 12
    }
  ];

  const barData = {
    labels: orderStats.monthlyOrders.map(item => item.month),
    datasets: [
      {
        data: orderStats.monthlyOrders.map(item => item.count)
      }
    ]
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
        <StatusBar style="dark" />
        <View className="flex-1 justify-center items-center bg-gray-50">
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text className="mt-4 text-gray-600">Đang tải thống kê...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        className="flex-1 bg-gray-50"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
      {/* Header */}
      <View className="bg-white px-4 py-4 flex-row items-center mb-4 shadow-sm">
        <TouchableOpacity 
          onPress={() => navigation.goBack()}
          className="mr-4"
        >
          <MaterialIcons name="arrow-back" size={24} color="#374151" />
        </TouchableOpacity>
        <Text className="text-xl font-bold text-gray-800">Thống kê đơn hàng</Text>
      </View>

      {/* Tổng quan */}
      <View className="bg-white mx-4 rounded-xl p-4 shadow-sm mb-4">
        <Text className="text-lg font-bold text-gray-800 mb-3">Tổng quan</Text>
        <View className="flex-row justify-between">
          <View className="items-center">
            <Text className="text-2xl font-bold text-blue-500">{orderStats.total}</Text>
            <Text className="text-sm text-gray-500 mt-1">Tổng đơn</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-blue-500">{orderStats.pending}</Text>
            <Text className="text-sm text-gray-500 mt-1">Đang xử lý</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-green-500">{orderStats.completed}</Text>
            <Text className="text-sm text-gray-500 mt-1">Hoàn thành</Text>
          </View>
          <View className="items-center">
            <Text className="text-2xl font-bold text-red-500">{orderStats.cancelled}</Text>
            <Text className="text-sm text-gray-500 mt-1">Đã hủy</Text>
          </View>
        </View>
      </View>

      {/* Biểu đồ tròn */}
      <View className="bg-white mx-4 rounded-xl p-4 shadow-sm mb-4">
        <Text className="text-lg font-bold text-gray-800 mb-3">Phân bổ trạng thái</Text>
        {orderStats.total > 0 ? (
          <View className="items-center">
            <PieChart
              data={pieData}
              width={width - 64}
              height={200}
              chartConfig={chartConfig}
              accessor="population"
              backgroundColor="transparent"
              paddingLeft="15"
              absolute
            />
          </View>
        ) : (
          <Text className="py-8 text-center text-gray-500">Chưa có dữ liệu đơn hàng để thống kê.</Text>
        )}
      </View>

      {/* Biểu đồ cột */}
      <View className="bg-white mx-4 rounded-xl p-4 shadow-sm mb-4">
        <Text className="text-lg font-bold text-gray-800 mb-3">Đơn hàng theo tháng</Text>
        <View className="items-center">
          <BarChart
            data={barData}
            width={width - 64}
            height={220}
            chartConfig={chartConfig}
            verticalLabelRotation={0}
            fromZero
            showBarTops
            showValuesOnTopOfBars
            yAxisLabel=""
            yAxisSuffix=""
          />
        </View>
      </View>

      {/* Thống kê chi tiết */}
      <View className="bg-white mx-4 rounded-xl p-4 shadow-sm mb-8">
        <Text className="text-lg font-bold text-gray-800 mb-3">Chi tiết thống kê</Text>
        <View className="border-b border-gray-100 pb-2 mb-2">
          <Text className="text-base text-gray-700">Tỷ lệ hoàn thành: <Text className="font-bold text-green-500">{orderStats.total ? Math.round((orderStats.completed / orderStats.total) * 100) : 0}%</Text></Text>
        </View>
        <View className="border-b border-gray-100 pb-2 mb-2">
          <Text className="text-base text-gray-700">Tỷ lệ hủy: <Text className="font-bold text-red-500">{orderStats.total ? Math.round((orderStats.cancelled / orderStats.total) * 100) : 0}%</Text></Text>
        </View>
        <View>
          <Text className="text-base text-gray-700">Trung bình đơn hàng/tháng: <Text className="font-bold text-blue-500">{Math.round(orderStats.monthlyOrders.reduce((sum, month) => sum + month.count, 0) / 6)}</Text></Text>
        </View>
      </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Statistics; 