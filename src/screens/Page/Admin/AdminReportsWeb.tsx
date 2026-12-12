import React, { useEffect, useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  askAdminCopilot,
  getAdminOrderRouteEstimate,
  getAdminSlaDashboard,
  getAllUsers,
  getAdminOrders,
  AdminCopilotEvidence,
  Order,
  SlaDashboard,
  User
} from '../../../services/admin.service';

type OrderStatusKey = 'pending' | 'processing' | 'shipping' | 'delivered' | 'cancelled';

const orderStatusRows: { key: OrderStatusKey; label: string; color: string }[] = [
  { key: 'pending', label: 'Chờ xác nhận', color: '#D99535' },
  { key: 'processing', label: 'Đã xác nhận', color: '#3986B7' },
  { key: 'shipping', label: 'Đang giao', color: '#7868C9' },
  { key: 'delivered', label: 'Đã giao', color: '#20A678' },
  { key: 'cancelled', label: 'Đã hủy', color: '#D06460' },
];

const metricBackgrounds: Record<string, string> = {
  blue: '#EAF2FF',
  violet: '#F0ECFF',
  orange: '#FFF2E5',
  green: '#E8F7F1',
};

const formatDateTime = (value: string | null) => {
  if (!value) return 'Chưa xác định';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Chưa xác định' : date.toLocaleString('vi-VN');
};

const getStatusKey = (status: string): OrderStatusKey | null => {
  const value = status.trim().toLocaleLowerCase('vi');
  if (value.includes('chờ') || value === 'pending') return 'pending';
  if (value.includes('xác nhận') || value === 'approved' || value === 'processing') return 'processing';
  if (
    (value.includes('giao') && !value.includes('đã giao')) ||
    value.includes('vận chuyển') ||
    ['shipping', 'shipped', 'delivering', 'in_transit'].includes(value)
  ) return 'shipping';
  if (value.includes('đã giao') || value === 'delivered' || value === 'completed') return 'delivered';
  if (value.includes('hủy') || value.includes('huỷ') || value === 'cancelled' || value === 'canceled') return 'cancelled';
  return null;
};

const AdminReportsWeb = () => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [slaDashboard, setSlaDashboard] = useState<SlaDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [copilotQuestion, setCopilotQuestion] = useState('');
  const [copilotAnswer, setCopilotAnswer] = useState('');
  const [copilotEvidence, setCopilotEvidence] = useState<AdminCopilotEvidence[]>([]);
  const [copilotSource, setCopilotSource] = useState('');
  const [copilotGeneratedAt, setCopilotGeneratedAt] = useState('');
  const [copilotOrdersAnalyzed, setCopilotOrdersAnalyzed] = useState<number | null>(null);
  const [copilotError, setCopilotError] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [routeEstimates, setRouteEstimates] = useState<Record<string, { arrival?: string; error?: string }>>({});
  const [routeEstimateLoadingId, setRouteEstimateLoadingId] = useState<string | null>(null);

  const loadData = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [nextUsers, nextOrders, nextSlaDashboard] = await Promise.all([
        getAllUsers(),
        getAdminOrders(),
        getAdminSlaDashboard()
      ]);
      setUsers(nextUsers);
      setOrders(nextOrders);
      setSlaDashboard(nextSlaDashboard);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Không thể tải dữ liệu thống kê.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const submitCopilotQuestion = async () => {
    if (!copilotQuestion.trim() || copilotLoading) return;
    setCopilotLoading(true);
    setCopilotError('');
    setCopilotAnswer('');
    setCopilotEvidence([]);
    setCopilotSource('');
    setCopilotGeneratedAt('');
    setCopilotOrdersAnalyzed(null);
    try {
      const response = await askAdminCopilot(copilotQuestion.trim());
      setCopilotAnswer(response.answer);
      setCopilotEvidence(response.evidence || []);
      setCopilotSource(response.source || '');
      setCopilotGeneratedAt(response.generatedAt || '');
      setCopilotOrdersAnalyzed(response.ordersAnalyzed ?? null);
    } catch (requestError) {
      setCopilotError(requestError instanceof Error ? requestError.message : 'Admin Copilot chưa thể trả lời.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const loadRouteEstimate = async (orderId: string) => {
    if (routeEstimateLoadingId) return;
    setRouteEstimateLoadingId(orderId);
    setRouteEstimates((current) => ({ ...current, [orderId]: {} }));
    try {
      const estimate = await getAdminOrderRouteEstimate(orderId);
      setRouteEstimates((current) => ({
        ...current,
        [orderId]: estimate.routes[0]?.estimatedArrival
          ? { arrival: estimate.routes[0].estimatedArrival }
          : { error: 'Không có tuyến phù hợp.' }
      }));
    } catch (routeError) {
      setRouteEstimates((current) => ({
        ...current,
        [orderId]: {
          error: routeError instanceof Error ? routeError.message : 'Không thể tính ETA tuyến đường.'
        }
      }));
    } finally {
      setRouteEstimateLoadingId(null);
    }
  };

  const summary = useMemo(() => {
    const roles = { admin: 0, shipper: 0, customer: 0 };
    users.forEach((user) => {
      const role = user.role?.toLowerCase() || 'customer';
      if (role === 'admin') roles.admin += 1;
      else if (role === 'shipper') roles.shipper += 1;
      else roles.customer += 1;
    });

    const statuses: Record<OrderStatusKey, number> = {
      pending: 0,
      processing: 0,
      shipping: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((order) => {
      const key = getStatusKey(order.status || '');
      if (key) statuses[key] += 1;
    });

    return { roles, statuses };
  }, [users, orders]);

  const orderTotal = useMemo(
    () => Object.values(summary.statuses).reduce((total, count) => total + count, 0),
    [summary.statuses],
  );

  const metricCards = [
    { title: 'Tổng người dùng', value: users.length, icon: 'people-outline' as const, tone: 'blue' },
    { title: 'Tổng đơn hàng', value: orders.length, icon: 'cube-outline' as const, tone: 'violet' },
    { title: 'Đang vận chuyển', value: summary.statuses.shipping, icon: 'bicycle-outline' as const, tone: 'orange' },
    { title: 'Đã giao thành công', value: summary.statuses.delivered, icon: 'checkmark-circle-outline' as const, tone: 'green' },
  ];

  const roleCards = [
    { title: 'Khách hàng', value: summary.roles.customer, icon: 'person-outline' as const, tone: '#3675C2' },
    { title: 'Shipper', value: summary.roles.shipper, icon: 'bicycle-outline' as const, tone: '#16805E' },
    { title: 'Quản trị viên', value: summary.roles.admin, icon: 'shield-checkmark-outline' as const, tone: '#8065C7' },
  ];
  const hotspotMaxOrders = Math.max(1, ...(slaDashboard?.hotspots.map((hotspot) => hotspot.openOrders) || []));

  return (
    <SafeAreaView style={styles.page} edges={['top']}>
      <StatusBar style="dark" />
      <View style={[styles.pageHeader, !isDesktop && styles.mobilePageHeader]}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>PHÂN TÍCH VẬN HÀNH</Text>
          <Text style={[styles.pageTitle, !isDesktop && styles.mobilePageTitle]}>Thống kê hệ thống</Text>
          <Text style={styles.pageSubtitle}>Trung tâm điều hành AI · rủi ro giao hàng, điểm nóng và hiệu suất shipper.</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.refreshButton}
          onPress={() => loadData(true)}
          disabled={refreshing}
        >
          {refreshing ? <ActivityIndicator size="small" color="#1768A5" /> : <Ionicons name="refresh-outline" size={19} color="#1768A5" />}
          {isDesktop && <Text style={styles.refreshText}>Cập nhật</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, !isDesktop && styles.mobileContent]} showsVerticalScrollIndicator={false}>
        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle-outline" size={18} color="#B54745" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => loadData(true)}>
              <Text style={styles.retryText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {loading && !refreshing ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color="#1768A5" />
            <Text style={styles.loadingText}>Đang tổng hợp số liệu...</Text>
          </View>
        ) : (
          <>
            <View style={styles.metricsGrid}>
              {metricCards.map((card) => (
                <View key={card.title} style={[styles.metricCard, { width: width >= 1440 ? '23.8%' : width >= 700 ? '48.8%' : '47.5%' }]}>
                  <View style={styles.metricTop}>
                    <View style={[styles.metricIcon, { backgroundColor: metricBackgrounds[card.tone] }]}>
                      <Ionicons name={card.icon} size={20} color={card.tone === 'blue' ? '#2865B6' : card.tone === 'violet' ? '#7356C8' : card.tone === 'orange' ? '#C27A2E' : '#16805E'} />
                    </View>
                    <Ionicons name="trending-up-outline" size={17} color="#9AA9B6" />
                  </View>
                  <Text style={styles.metricValue}>{card.value.toLocaleString('vi-VN')}</Text>
                  <Text style={styles.metricLabel}>{card.title}</Text>
                </View>
              ))}
            </View>

            <View style={[styles.panelsRow, isDesktop && styles.desktopPanelsRow]}>
              <View style={[styles.panel, styles.rolePanel]}>
                <View style={styles.panelHeading}>
                  <View>
                    <Text style={styles.panelTitle}>Cơ cấu người dùng</Text>
                    <Text style={styles.panelSubtitle}>Phân loại theo vai trò tài khoản</Text>
                  </View>
                  <View style={styles.panelIcon}>
                    <Ionicons name="people-outline" size={18} color="#1768A5" />
                  </View>
                </View>

                <View style={styles.roleSummary}>
                  {roleCards.map((card) => (
                    <View key={card.title} style={styles.roleCard}>
                      <View style={[styles.roleIcon, { backgroundColor: `${card.tone}18` }]}>
                        <Ionicons name={card.icon} size={19} color={card.tone} />
                      </View>
                      <Text style={styles.roleCount}>{card.value}</Text>
                      <Text style={styles.roleLabel}>{card.title}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.distributionSection}>
                  <View style={styles.distributionHeader}>
                    <Text style={styles.distributionTitle}>Tỷ trọng khách hàng</Text>
                    <Text style={styles.distributionPercent}>
                      {users.length ? Math.round((summary.roles.customer / users.length) * 100) : 0}%
                    </Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${users.length ? (summary.roles.customer / users.length) * 100 : 0}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.distributionHint}>
                    {summary.roles.customer} trong tổng số {users.length} tài khoản
                  </Text>
                </View>
              </View>

              <View style={[styles.panel, styles.statusPanel]}>
                <View style={styles.panelHeading}>
                  <View>
                    <Text style={styles.panelTitle}>Trạng thái đơn hàng</Text>
                    <Text style={styles.panelSubtitle}>Phân bổ theo tiến độ xử lý</Text>
                  </View>
                  <View style={[styles.panelIcon, styles.statusPanelIcon]}>
                    <Ionicons name="analytics-outline" size={18} color="#7158C2" />
                  </View>
                </View>

                <View style={styles.orderTotalBlock}>
                  <Text style={styles.orderTotal}>{orders.length.toLocaleString('vi-VN')}</Text>
                  <Text style={styles.orderTotalLabel}>đơn hàng trong hệ thống</Text>
                </View>

                <View style={styles.statusList}>
                  {orderStatusRows.map((row) => {
                    const count = summary.statuses[row.key];
                    const percentage = orderTotal ? Math.round((count / orderTotal) * 100) : 0;
                    return (
                      <View key={row.key} style={styles.statusRow}>
                        <View style={styles.statusRowTop}>
                          <View style={styles.statusLabelWrap}>
                            <View style={[styles.statusDot, { backgroundColor: row.color }]} />
                            <Text style={styles.statusLabel}>{row.label}</Text>
                          </View>
                          <Text style={styles.statusCount}>{count} <Text style={styles.statusPercent}>· {percentage}%</Text></Text>
                        </View>
                        <View style={styles.progressTrack}>
                          <View style={[styles.progressFill, { width: `${percentage}%`, backgroundColor: row.color }]} />
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            <View style={styles.slaPanel}>
              <View style={[styles.panelHeading, !isDesktop && styles.mobilePanelHeading]}>
                <View style={styles.panelHeadingCopy}>
                  <Text style={styles.panelTitle}>SLA giao hàng</Text>
                  <Text style={styles.panelSubtitle}>
                    Hạn tham chiếu {slaDashboard?.slaHours ?? 48} giờ từ lúc tạo đơn. Cảnh báo theo ngưỡng minh bạch, không phải xác suất ML.
                  </Text>
                </View>
                <View style={[styles.panelIcon, styles.slaIcon, styles.fixedPanelIcon]}>
                  <Ionicons name="time-outline" size={18} color="#B76B22" />
                </View>
              </View>

              {slaDashboard ? (
                <>
                  <View style={styles.slaMetrics}>
                    <View style={styles.slaMetric}>
                      <Text style={styles.slaMetricValue}>
                        {slaDashboard.metrics.deliverySuccessRatePercent === null
                          ? '—'
                          : `${slaDashboard.metrics.deliverySuccessRatePercent}%`}
                      </Text>
                      <Text style={styles.slaMetricLabel}>Tỷ lệ giao thành công</Text>
                    </View>
                    <View style={styles.slaMetric}>
                      <Text style={styles.slaMetricValue}>
                        {slaDashboard.metrics.onTimeRatePercent === null
                          ? '—'
                          : `${slaDashboard.metrics.onTimeRatePercent}%`}
                      </Text>
                      <Text style={styles.slaMetricLabel}>Giao đúng hạn</Text>
                    </View>
                    <View style={styles.slaMetric}>
                      <Text style={[styles.slaMetricValue, styles.overdueValue]}>
                        {slaDashboard.metrics.overdueOpenOrders}
                      </Text>
                      <Text style={styles.slaMetricLabel}>Đơn đang trễ</Text>
                    </View>
                    <View style={styles.slaMetric}>
                      <Text style={[styles.slaMetricValue, styles.atRiskValue]}>
                        {slaDashboard.metrics.atRiskOpenOrders}
                      </Text>
                      <Text style={styles.slaMetricLabel}>Có nguy cơ trễ</Text>
                    </View>
                    <View style={styles.slaMetric}>
                      <Text style={styles.slaMetricValue}>
                        {slaDashboard.metrics.deliveredLate}
                      </Text>
                      <Text style={styles.slaMetricLabel}>Đã giao trễ</Text>
                    </View>
                  </View>

                  <View style={styles.riskListHeading}>
                    <Text style={styles.riskListTitle}>Đơn cần chú ý</Text>
                    <Text style={styles.riskListCaption}>
                      {slaDashboard.atRiskOrders.length} đơn gần hạn hoặc đã quá hạn
                    </Text>
                  </View>
                  {slaDashboard.atRiskOrders.length ? (
                    <View style={styles.riskList}>
                      {slaDashboard.atRiskOrders.slice(0, 10).map((order) => (
                        <View key={order.orderId} style={[styles.riskRow, !isDesktop && styles.mobileRiskRow]}>
                          <View style={[
                            styles.riskDot,
                            order.riskLevel === 'overdue' ? styles.riskDotOverdue : styles.riskDotAtRisk
                          ]} />
                          <View style={styles.riskOrderCopy}>
                            <Text style={styles.riskOrderTitle}>
                              Đơn #{order.orderId} · {order.deliveryArea}
                            </Text>
                            <Text style={styles.riskReason}>{order.riskReason || 'Cần kiểm tra tiến độ'}</Text>
                            {order.elapsedSlaPercent !== null ? (
                              <Text style={styles.riskSignal}>
                                Đã dùng {order.elapsedSlaPercent}% SLA
                                {order.statusAgeHours !== null ? ` · trạng thái ${order.statusAgeHours} giờ` : ''}
                              </Text>
                            ) : null}
                            {order.riskFactors.slice(1).map((factor) => (
                              <Text key={factor} style={styles.riskSignal}>{factor}</Text>
                            ))}
                            {routeEstimates[order.orderId]?.arrival ? (
                              <Text style={styles.routeEtaText}>
                                ETA theo GPS: {formatDateTime(routeEstimates[order.orderId].arrival || null)}
                              </Text>
                            ) : null}
                            {routeEstimates[order.orderId]?.error ? (
                              <Text style={styles.routeEtaError}>{routeEstimates[order.orderId].error}</Text>
                            ) : null}
                          </View>
                            <View style={[styles.riskActions, !isDesktop && styles.mobileRiskActions]}>
                              <Text style={[styles.riskDeadline, !isDesktop && styles.mobileRiskDeadline]}>
                                SLA: {formatDateTime(order.expectedDeliveryAt)}
                              </Text>
                              {order.canEstimateRoute ? (
                                <TouchableOpacity
                                  accessibilityRole="button"
                                  style={styles.routeEtaButton}
                                  onPress={() => loadRouteEstimate(order.orderId)}
                                  disabled={routeEstimateLoadingId !== null}
                                >
                                  {routeEstimateLoadingId === order.orderId
                                    ? <ActivityIndicator size="small" color="#1768A5" />
                                    : <Text style={styles.routeEtaButtonText}>Tính ETA GPS</Text>}
                                </TouchableOpacity>
                              ) : (
                                <Text style={styles.routeEtaUnavailable}>ETA cần đơn đang giao + GPS mới</Text>
                              )}
                            </View>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.noRiskText}>Hiện không có đơn đang trễ hoặc sắp chạm ngưỡng SLA.</Text>
                  )}
                  <Text style={styles.slaFootnote}>
                    Tỷ lệ giao thành công tính trên đơn không bị hủy; tỷ lệ đúng hạn dựa trên {slaDashboard.metrics.measurableDeliveredOrders} đơn đã giao có đủ mốc thời gian.
                  </Text>
                </>
              ) : (
                <Text style={styles.noRiskText}>Chưa có dữ liệu SLA.</Text>
              )}
            </View>

            <View style={styles.hotspotPanel}>
              <View style={[styles.panelHeading, !isDesktop && styles.mobilePanelHeading]}>
                <View style={styles.panelHeadingCopy}>
                  <Text style={styles.panelTitle}>Điểm nóng giao hàng</Text>
                  <Text style={styles.panelSubtitle}>Khu vực được xếp theo số đơn mở và mức độ trễ cần ưu tiên.</Text>
                </View>
                <View style={[styles.hotspotIcon, styles.fixedPanelIcon]}>
                  <Ionicons name="location-outline" size={18} color="#C06A35" />
                </View>
              </View>
              {slaDashboard?.hotspots.length ? (
                <View style={styles.hotspotList}>
                  {slaDashboard.hotspots.slice(0, 6).map((hotspot, index) => (
                    <View key={hotspot.area} style={styles.hotspotRow}>
                      <View style={styles.hotspotRank}><Text style={styles.hotspotRankText}>{index + 1}</Text></View>
                      <View style={styles.hotspotCopy}>
                        <View style={styles.hotspotTitleRow}>
                          <Text style={styles.hotspotArea} numberOfLines={1}>{hotspot.area}</Text>
                          <Text style={styles.hotspotCount}>{hotspot.openOrders} đơn mở</Text>
                        </View>
                        <View style={styles.hotspotTrack}>
                          <View style={[
                            styles.hotspotFill,
                            { width: `${Math.max(4, (hotspot.openOrders / hotspotMaxOrders) * 100)}%` },
                            hotspot.overdueOrders > 0 && styles.hotspotFillUrgent
                          ]} />
                        </View>
                        <Text style={styles.hotspotDetails}>
                          {hotspot.overdueOrders} trễ · {hotspot.atRiskOrders} nguy cơ · {hotspot.riskRatePercent}% đơn mở cần chú ý
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.noRiskText}>Chưa có đơn đang xử lý để phân tích khu vực.</Text>
              )}
            </View>

            <View style={styles.copilotPanel}>
              <View style={styles.panelHeading}>
                <View style={styles.copilotHeading}>
                  <View style={styles.copilotIcon}>
                    <Ionicons name="sparkles-outline" size={19} color="#6B54B8" />
                  </View>
                  <View>
                    <Text style={styles.panelTitle}>Admin AI Copilot</Text>
                      <Text style={styles.panelSubtitle}>Hỏi tự nhiên; câu hỏi vận hành được đối chiếu trực tiếp với số liệu đơn hàng.</Text>
                  </View>
                </View>
                <Text style={styles.readOnlyBadge}>CHỈ ĐỌC</Text>
              </View>

              <View style={styles.suggestionRow}>
                {[
                  'Đơn nào có nguy cơ giao trễ cao nhất?',
                  'Khu vực nào có nhiều đơn cần xử lý nhất?',
                  'Hiệu suất giao đúng hạn của shipper ra sao?'
                ].map((suggestion) => (
                  <TouchableOpacity
                    key={suggestion}
                    style={styles.suggestionChip}
                    onPress={() => setCopilotQuestion(suggestion)}
                  >
                    <Text style={styles.suggestionText}>{suggestion}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                accessibilityLabel="Câu hỏi cho Admin AI Copilot"
                value={copilotQuestion}
                onChangeText={setCopilotQuestion}
                onSubmitEditing={submitCopilotQuestion}
                placeholder="Ví dụ: Có bao nhiêu đơn đang trễ ở khu vực trung tâm?"
                placeholderTextColor="#9AA9B6"
                maxLength={1500}
                multiline
                style={styles.copilotInput}
              />
              <View style={styles.copilotActionRow}>
                <Text style={styles.readOnlyNote}>
                  Copilot không thể thay đổi đơn. Mọi thao tác cần admin tự xem xét và xác nhận.
                </Text>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.askButton, (!copilotQuestion.trim() || copilotLoading) && styles.askButtonDisabled]}
                  onPress={submitCopilotQuestion}
                  disabled={!copilotQuestion.trim() || copilotLoading}
                >
                  {copilotLoading
                    ? <ActivityIndicator size="small" color="#FFFFFF" />
                    : <Ionicons name="send-outline" size={16} color="#FFFFFF" />}
                  <Text style={styles.askButtonText}>Hỏi Copilot</Text>
                </TouchableOpacity>
              </View>

              {copilotError ? (
                <View style={styles.copilotError}>
                  <Ionicons name="alert-circle-outline" size={17} color="#B54745" />
                  <Text style={styles.copilotErrorText}>{copilotError}</Text>
                </View>
              ) : null}
              {copilotAnswer ? (
                <View style={styles.copilotAnswer}>
                  <Text style={styles.answerLabel}>PHÂN TÍCH</Text>
                  <Text style={styles.answerText}>{copilotAnswer}</Text>
                  <Text style={styles.answerSource}>
                    {copilotSource === 'verified_order_metrics'
                      ? 'Đã đối chiếu với dữ liệu đơn hàng'
                      : 'Tóm tắt AI dựa trên số liệu hệ thống'}
                    {copilotOrdersAnalyzed !== null ? ` · ${copilotOrdersAnalyzed} đơn trong hệ thống` : ''}
                    {copilotGeneratedAt ? ` · ${formatDateTime(copilotGeneratedAt)}` : ''}
                  </Text>
                  {copilotEvidence.length ? (
                    <View style={styles.evidenceList}>
                      {copilotEvidence.slice(0, 6).map((item) => (
                        <View key={`${item.label}-${item.value}`} style={styles.evidenceItem}>
                          <Text style={styles.evidenceLabel}>{item.label}</Text>
                          <Text style={styles.evidenceValue}>{item.value}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {!users.length && !orders.length ? (
              <View style={styles.dataHint}>
                <Ionicons name="information-circle-outline" size={17} color="#71869A" />
                <Text style={styles.dataHintText}>Chưa có dữ liệu để tổng hợp. Số liệu sẽ cập nhật khi hệ thống phát sinh tài khoản hoặc đơn hàng.</Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F3F6FA' },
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
  eyebrow: { color: '#5082A8', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  pageTitle: { color: '#1C344B', fontSize: 24, fontWeight: '800', marginTop: 5 },
  mobilePageTitle: { fontSize: 20 },
  pageSubtitle: { color: '#8291A1', fontSize: 12, marginTop: 5 },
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
  refreshText: { color: '#1768A5', fontSize: 12, fontWeight: '700', marginLeft: 7 },
  content: {
    width: '100%',
    maxWidth: 1240,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 30,
  },
  mobileContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
  },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  metricCard: {
    minHeight: 138,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metricIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  metricblue: { backgroundColor: '#EAF2FF' },
  metricviolet: { backgroundColor: '#F0ECFF' },
  metricorange: { backgroundColor: '#FFF2E5' },
  metricgreen: { backgroundColor: '#E8F7F1' },
  metricValue: { color: '#1D344A', fontSize: 25, fontWeight: '800', marginTop: 13 },
  metricLabel: { color: '#8190A0', fontSize: 11, marginTop: 2 },
  panelsRow: { gap: 14 },
  desktopPanelsRow: { flexDirection: 'row', alignItems: 'stretch' },
  panel: {
    padding: 19,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  rolePanel: { flex: 1.05 },
  statusPanel: { flex: 0.95 },
  slaPanel: {
    marginTop: 16,
    padding: 19,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  slaIcon: { backgroundColor: '#FFF2E5' },
  slaMetrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  slaMetric: { flexGrow: 1, flexBasis: 130, padding: 13, borderRadius: 12, backgroundColor: '#F7F9FC' },
  slaMetricValue: { color: '#29435A', fontSize: 21, fontWeight: '800' },
  overdueValue: { color: '#C34F4B' },
  atRiskValue: { color: '#C17A2E' },
  slaMetricLabel: { color: '#8291A1', fontSize: 10, marginTop: 4 },
  riskListHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 21, marginBottom: 8 },
  riskListTitle: { color: '#29435A', fontSize: 12, fontWeight: '800' },
  riskListCaption: { color: '#8998A6', fontSize: 10 },
  riskList: { borderTopWidth: 1, borderTopColor: '#EDF1F5' },
  riskRow: { minHeight: 58, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F0F3F6', paddingVertical: 9 },
  mobileRiskRow: { flexWrap: 'wrap', alignItems: 'flex-start' },
  riskDot: { width: 8, height: 8, borderRadius: 4, marginRight: 10 },
  riskDotOverdue: { backgroundColor: '#D06460' },
  riskDotAtRisk: { backgroundColor: '#D99535' },
  riskOrderCopy: { flex: 1 },
  riskOrderTitle: { color: '#435C71', fontSize: 11, fontWeight: '700' },
  riskReason: { color: '#8998A6', fontSize: 10, marginTop: 4 },
  riskSignal: { color: '#9A7441', fontSize: 9, lineHeight: 14, marginTop: 3 },
  riskDeadline: { color: '#6E8090', fontSize: 10, marginLeft: 12, textAlign: 'right' },
  riskActions: { alignItems: 'flex-end', marginLeft: 12 },
  mobileRiskActions: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginLeft: 0,
    marginTop: 7,
  },
  mobileRiskDeadline: { marginLeft: 18, textAlign: 'left' },
  routeEtaButton: { minHeight: 28, justifyContent: 'center', paddingHorizontal: 8, marginTop: 4, borderRadius: 8, backgroundColor: '#EDF5FB' },
  routeEtaButtonText: { color: '#1768A5', fontSize: 9, fontWeight: '700' },
  routeEtaUnavailable: { color: '#97A3AE', fontSize: 8, marginTop: 5, textAlign: 'right', maxWidth: 130 },
  routeEtaText: { color: '#1768A5', fontSize: 10, marginTop: 4 },
  routeEtaError: { color: '#B54745', fontSize: 9, marginTop: 4 },
  noRiskText: { color: '#8190A0', fontSize: 11, marginTop: 15 },
  slaFootnote: { color: '#93A0AC', fontSize: 9, marginTop: 12 },
  hotspotPanel: {
    marginTop: 16,
    padding: 19,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  hotspotIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF1E7' },
  hotspotList: { marginTop: 14, borderTopWidth: 1, borderTopColor: '#EDF1F5' },
  hotspotRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F3F6' },
  hotspotRank: { width: 27, height: 27, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF1E7', marginRight: 11 },
  hotspotRankText: { color: '#B86A37', fontSize: 10, fontWeight: '800' },
  hotspotCopy: { flex: 1 },
  hotspotTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  hotspotArea: { flex: 1, color: '#435C71', fontSize: 11, fontWeight: '700' },
  hotspotCount: { color: '#687E91', fontSize: 9, fontWeight: '700' },
  hotspotTrack: { height: 6, overflow: 'hidden', borderRadius: 5, backgroundColor: '#EDF1F5', marginTop: 7 },
  hotspotFill: { height: '100%', borderRadius: 5, backgroundColor: '#D99535' },
  hotspotFillUrgent: { backgroundColor: '#D06460' },
  hotspotDetails: { color: '#8998A6', fontSize: 9, marginTop: 5 },
  copilotPanel: {
    marginTop: 16,
    padding: 19,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EEF3',
    shadowColor: '#173A5A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  copilotHeading: { flexDirection: 'row', alignItems: 'center' },
  copilotIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F0ECFF', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  readOnlyBadge: { color: '#16805E', fontSize: 9, fontWeight: '800', letterSpacing: 0.6, backgroundColor: '#E8F7F1', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 20 },
  suggestionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18, marginBottom: 12 },
  suggestionChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 16, backgroundColor: '#F4F1FF' },
  suggestionText: { color: '#6B54B8', fontSize: 10, fontWeight: '600' },
  copilotInput: { minHeight: 84, maxHeight: 160, padding: 12, borderWidth: 1, borderColor: '#DFE7EF', borderRadius: 12, color: '#29435A', fontSize: 12, textAlignVertical: 'top' },
  copilotActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 10 },
  readOnlyNote: { flex: 1, color: '#8291A1', fontSize: 10, lineHeight: 15 },
  askButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, borderRadius: 10, backgroundColor: '#6B54B8' },
  askButtonDisabled: { opacity: 0.55 },
  askButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700', marginLeft: 6 },
  copilotError: { flexDirection: 'row', alignItems: 'center', marginTop: 12, padding: 11, borderRadius: 10, backgroundColor: '#FFF0EE' },
  copilotErrorText: { flex: 1, color: '#A63D39', fontSize: 11, marginLeft: 8 },
  copilotAnswer: { marginTop: 14, padding: 14, borderRadius: 12, backgroundColor: '#F7F5FF', borderWidth: 1, borderColor: '#E9E3FF' },
  answerLabel: { color: '#8065C7', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  answerText: { color: '#435C71', fontSize: 12, lineHeight: 19, marginTop: 7 },
  answerSource: { color: '#8393A2', fontSize: 9, lineHeight: 14, marginTop: 9 },
  evidenceList: { marginTop: 11, paddingTop: 9, borderTopWidth: 1, borderTopColor: '#E9E3FF' },
  evidenceItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  evidenceLabel: { flex: 1, color: '#736B91', fontSize: 9, fontWeight: '600' },
  evidenceValue: { flex: 1.4, color: '#435C71', fontSize: 9, textAlign: 'right' },
  panelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mobilePanelHeading: { alignItems: 'flex-start' },
  panelHeadingCopy: { flex: 1, minWidth: 0, marginRight: 12 },
  panelTitle: { color: '#29435A', fontSize: 14, fontWeight: '800', flexShrink: 1 },
  panelSubtitle: { color: '#8998A6', fontSize: 10, lineHeight: 15, marginTop: 4, flexShrink: 1 },
  panelIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FB' },
  fixedPanelIcon: { flexShrink: 0 },
  statusPanelIcon: { backgroundColor: '#F0EDFF' },
  roleSummary: { flexDirection: 'row', justifyContent: 'space-between', gap: 9, marginTop: 19 },
  roleCard: {
    flex: 1,
    minHeight: 111,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 9,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
  },
  roleIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  roleCount: { color: '#29435A', fontSize: 17, fontWeight: '800', marginTop: 7 },
  roleLabel: { color: '#8291A1', fontSize: 9, marginTop: 2, textAlign: 'center' },
  distributionSection: { marginTop: 20, paddingTop: 15, borderTopWidth: 1, borderColor: '#EDF1F5' },
  distributionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  distributionTitle: { color: '#63788B', fontSize: 10, fontWeight: '600' },
  distributionPercent: { color: '#D04F67', fontSize: 11, fontWeight: '800' },
  progressTrack: { height: 7, overflow: 'hidden', borderRadius: 5, backgroundColor: '#EDF1F5' },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: '#D7667E' },
  distributionHint: { color: '#93A0AC', fontSize: 9, marginTop: 7 },
  orderTotalBlock: { flexDirection: 'row', alignItems: 'baseline', marginTop: 18 },
  orderTotal: { color: '#263F56', fontSize: 24, fontWeight: '800' },
  orderTotalLabel: { color: '#8B99A7', fontSize: 10, marginLeft: 7 },
  statusList: { gap: 12, marginTop: 17 },
  statusRow: { gap: 6 },
  statusRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusLabelWrap: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 7, height: 7, borderRadius: 4, marginRight: 7 },
  statusLabel: { color: '#667B8E', fontSize: 10 },
  statusCount: { color: '#435C71', fontSize: 10, fontWeight: '700' },
  statusPercent: { color: '#9AA7B3', fontWeight: '500' },
  loadingState: { minHeight: 360, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#8190A0', fontSize: 12, marginTop: 10 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#FFF0EE', marginBottom: 14 },
  errorText: { flex: 1, color: '#A63D39', fontSize: 11, marginLeft: 8 },
  retryText: { color: '#1768A5', fontSize: 11, fontWeight: '700', marginLeft: 10 },
  dataHint: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#EAF3FB' },
  dataHintText: { flex: 1, color: '#627C93', fontSize: 10, lineHeight: 15, marginLeft: 8 },
});

export default AdminReportsWeb;
