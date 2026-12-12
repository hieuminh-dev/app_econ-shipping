import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker, Polyline, Region, UrlTile } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { MaterialIcons } from '@expo/vector-icons';
import { decodeRoutePolylines } from '../../../services/directions.service';
import {
  getShipperRoutePlan,
  ShipperRoutePlan,
} from '../../../services/shipper.service';

interface ShipperSmartShiftProps {
  visible: boolean;
  origin: { latitude: number; longitude: number } | null;
  onClose: () => void;
}

const formatDistance = (meters: number) =>
  meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;

const formatDuration = (seconds: number) => {
  const totalMinutes = Math.ceil(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours} giờ ${minutes} phút` : `${totalMinutes} phút`;
};

const formatArrival = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Chưa xác định'
    : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
};

const getRiskStyle = (riskLevel: string) => {
  if (riskLevel === 'overdue') return { label: 'Quá hạn SLA', color: '#B54745', background: '#FFF0EE' };
  if (riskLevel === 'at_risk') return { label: 'Sắp đến hạn', color: '#A96818', background: '#FFF3DF' };
  if (riskLevel === 'unknown') return { label: 'Chưa đủ dữ liệu SLA', color: '#687B8D', background: '#F0F3F6' };
  return { label: 'Trong hạn SLA', color: '#16805E', background: '#E7F7EF' };
};

const ShipperSmartShift = ({ visible, origin, onClose }: ShipperSmartShiftProps) => {
  const [currentOrigin, setCurrentOrigin] = useState(origin);
  const [plan, setPlan] = useState<ShipperRoutePlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshingLocation, setRefreshingLocation] = useState(false);
  const [error, setError] = useState('');
  const [polylineError, setPolylineError] = useState('');
  const [decodedSegments, setDecodedSegments] = useState<
    Array<{ orderId: string; coordinates: { latitude: number; longitude: number }[] }>
  >([]);

  const loadPlan = useCallback(async (
    position: { latitude: number; longitude: number },
    orderedOrderIds?: string[],
  ) => {
    setLoading(true);
    setError('');
    try {
      const nextPlan = await getShipperRoutePlan(
        position.latitude,
        position.longitude,
        orderedOrderIds,
      );
      setPlan(nextPlan);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể lập tuyến giao hàng');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshRouteFromCurrentLocation = useCallback(async () => {
    setRefreshingLocation(true);
    setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Cần cấp quyền vị trí để lập tuyến giao hàng');
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const nextOrigin = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCurrentOrigin(nextOrigin);
      await loadPlan(nextOrigin);
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Không thể lấy vị trí hiện tại');
    } finally {
      setRefreshingLocation(false);
    }
  }, [loadPlan]);

  useEffect(() => {
    if (!visible) return;
    setCurrentOrigin(origin);
    setPlan(null);
    setError('');
    if (origin) {
      void loadPlan(origin);
    } else {
      void refreshRouteFromCurrentLocation();
    }
  }, [visible, origin, loadPlan, refreshRouteFromCurrentLocation]);

  useEffect(() => {
    if (!plan) {
      setDecodedSegments([]);
      setPolylineError('');
      return;
    }

    try {
      setDecodedSegments(plan.segments.map((segment) => ({
        orderId: segment.toOrderId,
        coordinates: decodeRoutePolylines(segment.polylines),
      })));
      setPolylineError('');
    } catch (decodeError) {
      setDecodedSegments([]);
      setPolylineError(
        decodeError instanceof Error ? decodeError.message : 'Không thể hiển thị đường đi trên bản đồ',
      );
    }
  }, [plan]);

  const mapRegion = useMemo<Region>(() => {
    const points = [
      ...(plan?.origin ? [plan.origin] : []),
      ...(!plan && currentOrigin ? [currentOrigin] : []),
      ...(plan?.stops.map((stop) => stop.location) || []),
    ];
    if (!points.length) {
      return {
        latitude: 10.8231,
        longitude: 106.6297,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      };
    }

    const latitudes = points.map((point) => point.latitude);
    const longitudes = points.map((point) => point.longitude);
    const latitudeDelta = Math.max(0.025, Math.max(...latitudes) - Math.min(...latitudes) + 0.02);
    const longitudeDelta = Math.max(0.025, Math.max(...longitudes) - Math.min(...longitudes) + 0.02);
    return {
      latitude: (Math.max(...latitudes) + Math.min(...latitudes)) / 2,
      longitude: (Math.max(...longitudes) + Math.min(...longitudes)) / 2,
      latitudeDelta,
      longitudeDelta,
    };
  }, [plan, currentOrigin]);

  const moveStop = async (index: number, offset: number) => {
    if (!plan || !currentOrigin || loading) return;
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= plan.stops.length) return;
    const orderedIds = plan.stops.map((stop) => stop.orderId);
    [orderedIds[index], orderedIds[nextIndex]] = [orderedIds[nextIndex], orderedIds[index]];
    await loadPlan(currentOrigin, orderedIds);
  };

  const nextStop = plan?.stops[0];
  const nextStopRisk = nextStop ? getRiskStyle(nextStop.riskLevel) : null;
  const mapOrigin = plan?.origin ?? currentOrigin;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <View style={styles.headerIcon}>
            <MaterialIcons name="route" size={23} color="#1768A5" />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.headerTitle}>Ca giao hàng thông minh</Text>
            <Text style={styles.headerSubtitle}>Tuyến trong ngày · ưu tiên SLA và khoảng cách</Text>
          </View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Đóng ca giao hàng" onPress={onClose} style={styles.closeButton}>
            <MaterialIcons name="close" size={23} color="#5F7182" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {error ? (
            <View style={styles.errorBanner}>
              <MaterialIcons name="error-outline" size={19} color="#B54745" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  if (currentOrigin) void loadPlan(currentOrigin);
                  else void refreshRouteFromCurrentLocation();
                }}
              >
                <Text style={styles.retryText}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.progressCard}>
            <View style={styles.progressTop}>
              <View>
                <Text style={styles.eyebrow}>TIẾN ĐỘ CA HÔM NAY</Text>
                <Text style={styles.progressCount}>
                  {plan?.progress.completed ?? 0}
                  <Text style={styles.progressTotal}> / {plan?.progress.total ?? 0} điểm</Text>
                </Text>
              </View>
              <View style={styles.percentBadge}>
                <Text style={styles.percentText}>{plan?.progress.percent ?? 0}%</Text>
              </View>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${plan?.progress.percent ?? 0}%` }]} />
            </View>
            <View style={styles.routeSummary}>
              <View style={styles.summaryItem}>
                <MaterialIcons name="place" size={17} color="#1768A5" />
                <Text style={styles.summaryText}>{formatDistance(plan?.totalDistanceMeters ?? 0)}</Text>
              </View>
              <View style={styles.summaryItem}>
                <MaterialIcons name="schedule" size={17} color="#1768A5" />
                <Text style={styles.summaryText}>{formatDuration(plan?.totalDurationSeconds ?? 0)}</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Cập nhật vị trí và tuyến giao hàng"
                style={styles.refreshButton}
                onPress={() => void refreshRouteFromCurrentLocation()}
                disabled={loading || refreshingLocation}
              >
                {refreshingLocation ? (
                  <ActivityIndicator size="small" color="#1768A5" />
                ) : (
                  <MaterialIcons name="my-location" size={17} color="#1768A5" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {nextStop ? (
            <View style={styles.nextStopCard}>
              <View style={styles.nextStopTop}>
                <View style={styles.nextStopLabel}>
                  <MaterialIcons name="near-me" size={17} color="#FFFFFF" />
                  <Text style={styles.nextStopEyebrow}>ĐƠN TIẾP THEO</Text>
                </View>
                {nextStopRisk ? (
                  <View style={[styles.riskBadge, { backgroundColor: nextStopRisk.background }]}>
                    <Text style={[styles.riskText, { color: nextStopRisk.color }]}>{nextStopRisk.label}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.nextStopName} numberOfLines={1}>{nextStop.orderName}</Text>
              <Text style={styles.nextStopCode}>Mã đơn #{nextStop.orderId} · ETA {formatArrival(nextStop.estimatedArrival)}</Text>
              <Text style={styles.nextStopAddress} numberOfLines={2}>{nextStop.recipientAddress}</Text>
              <View style={styles.recommendation}>
                <MaterialIcons name="auto-awesome" size={16} color="#C9E6FF" />
                <Text style={styles.recommendationText}>
                  {plan?.routeMode === 'manual'
                    ? 'Thứ tự đang theo lựa chọn của bạn'
                    : nextStop.recommendationReason}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Bản đồ tuyến giao</Text>
              <Text style={styles.sectionSubtitle}>
                {plan?.stops.length ?? 0} điểm giao đang được phân công
              </Text>
            </View>
            {plan?.routeMode === 'manual' ? (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.resetButton}
                disabled={loading}
                onPress={() => currentOrigin && void loadPlan(currentOrigin)}
              >
                <MaterialIcons name="auto-awesome" size={15} color="#1768A5" />
                <Text style={styles.resetButtonText}>Gợi ý lại</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.mapCard}>
            <MapView
              key={plan?.generatedAt || `${currentOrigin?.latitude ?? ''},${currentOrigin?.longitude ?? ''}`}
              style={styles.map}
              mapType="none"
              initialRegion={mapRegion}
              rotateEnabled={false}
              pitchEnabled={false}
              showsUserLocation={false}
              loadingEnabled
            >
              <UrlTile
                urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maximumZ={19}
                tileSize={256}
              />
              {mapOrigin ? (
                <Marker coordinate={mapOrigin} title="Vị trí hiện tại">
                  <View style={styles.originMarker}>
                    <MaterialIcons name="my-location" size={15} color="#FFFFFF" />
                  </View>
                </Marker>
              ) : null}
              {plan?.stops.map((stop, index) => (
                <Marker
                  key={stop.orderId}
                  coordinate={stop.location}
                  title={`Điểm ${index + 1} · ${stop.orderName}`}
                  description={stop.recipientAddress}
                >
                  <View style={styles.stopMarker}>
                    <Text style={styles.stopMarkerText}>{index + 1}</Text>
                  </View>
                </Marker>
              ))}
              {decodedSegments.map((segment) => (
                <Polyline
                  key={segment.orderId}
                  coordinates={segment.coordinates}
                  strokeWidth={5}
                  strokeColor="#1768A5"
                  tappable={false}
                />
              ))}
            </MapView>
            <View pointerEvents="none" style={styles.mapAttribution}>
              <Text style={styles.mapAttributionText}>© OpenStreetMap contributors</Text>
            </View>
            {loading ? (
              <View style={styles.mapLoading}>
                <ActivityIndicator size="small" color="#1768A5" />
                <Text style={styles.mapLoadingText}>Đang tính tuyến và ETA...</Text>
              </View>
            ) : null}
          </View>
          {polylineError ? <Text style={styles.polylineError}>{polylineError}</Text> : null}

          {plan?.unroutableStops.length ? (
            <View style={styles.warningCard}>
              <MaterialIcons name="warning-amber" size={19} color="#A96818" />
              <View style={styles.warningCopy}>
                <Text style={styles.warningTitle}>
                  {plan.unroutableStops.length} đơn chưa thể đưa lên tuyến
                </Text>
                {plan.unroutableStops.map((stop) => (
                  <Text key={stop.orderId} style={styles.warningText} numberOfLines={2}>
                    #{stop.orderId} · {stop.error}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Thứ tự các điểm giao</Text>
              <Text style={styles.sectionSubtitle}>Dùng mũi tên để tự sắp xếp lại</Text>
            </View>
          </View>

          {loading && !plan ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color="#1768A5" />
              <Text style={styles.loadingText}>Đang tạo lộ trình cho các đơn được giao...</Text>
            </View>
          ) : plan?.stops.length ? (
            <View style={styles.stopList}>
              {plan.stops.map((stop, index) => {
                const risk = getRiskStyle(stop.riskLevel);
                return (
                  <View key={stop.orderId} style={styles.stopCard}>
                    <View style={styles.stopNumber}>
                      <Text style={styles.stopNumberText}>{index + 1}</Text>
                    </View>
                    <View style={styles.stopCopy}>
                      <View style={styles.stopTitleRow}>
                        <Text style={styles.stopName} numberOfLines={1}>{stop.orderName}</Text>
                        <View style={[styles.riskBadgeSmall, { backgroundColor: risk.background }]}>
                          <Text style={[styles.riskTextSmall, { color: risk.color }]}>{risk.label}</Text>
                        </View>
                      </View>
                      <Text style={styles.stopCode}>#{stop.orderId} · {stop.status} · ETA {formatArrival(stop.estimatedArrival)}</Text>
                      <Text style={styles.stopAddress} numberOfLines={2}>{stop.recipientAddress}</Text>
                      <Text style={styles.stopReason}>{stop.recommendationReason}</Text>
                    </View>
                    <View style={styles.reorderActions}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Đưa đơn ${stop.orderId} lên trước`}
                        style={[styles.reorderButton, index === 0 && styles.disabledReorderButton]}
                        disabled={index === 0 || loading}
                        onPress={() => void moveStop(index, -1)}
                      >
                        <MaterialIcons name="keyboard-arrow-up" size={23} color={index === 0 ? '#B7C2CB' : '#1768A5'} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Đưa đơn ${stop.orderId} xuống sau`}
                        style={[styles.reorderButton, index === plan.stops.length - 1 && styles.disabledReorderButton]}
                        disabled={index === plan.stops.length - 1 || loading}
                        onPress={() => void moveStop(index, 1)}
                      >
                        <MaterialIcons name="keyboard-arrow-down" size={23} color={index === plan.stops.length - 1 ? '#B7C2CB' : '#1768A5'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <MaterialIcons name="task-alt" size={31} color="#16805E" />
              <Text style={styles.emptyTitle}>
                {plan?.unroutableStops.length
                  ? 'Chưa thể lập tuyến cho một số đơn'
                  : 'Không còn điểm giao cần xử lý'}
              </Text>
              <Text style={styles.emptyText}>
                {plan?.unroutableStops.length
                  ? 'Kiểm tra địa chỉ nhận trong các cảnh báo bên trên.'
                  : 'Các đơn đã giao được tính vào tiến độ trong ngày.'}
              </Text>
            </View>
          )}

          <View style={styles.methodNote}>
            <MaterialIcons name="info-outline" size={17} color="#74889A" />
            <Text style={styles.methodText}>
              Tuyến gợi ý ưu tiên đơn đang giao, nguy cơ SLA và khoảng cách. ETA là ước tính theo tuyến đường, không thay thế tình hình giao thông thực tế.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F3F6FA' },
  header: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5ECF2',
  },
  headerIcon: { width: 43, height: 43, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FB' },
  headerCopy: { flex: 1, marginHorizontal: 11 },
  headerTitle: { color: '#1C344B', fontSize: 16, fontWeight: '800' },
  headerSubtitle: { color: '#8291A1', fontSize: 10, marginTop: 4 },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: '#F2F5F7' },
  content: { padding: 16, paddingBottom: 30 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 12, borderRadius: 12, backgroundColor: '#FFF0EE' },
  errorText: { flex: 1, color: '#A63D39', fontSize: 11, lineHeight: 16 },
  retryText: { color: '#1768A5', fontSize: 11, fontWeight: '800' },
  progressCard: { padding: 17, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EDF3' },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { color: '#8092A2', fontSize: 9, fontWeight: '800', letterSpacing: 0.9 },
  progressCount: { color: '#1D344A', fontSize: 25, fontWeight: '800', marginTop: 5 },
  progressTotal: { color: '#8190A0', fontSize: 13, fontWeight: '600' },
  percentBadge: { minWidth: 49, height: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9, borderRadius: 12, backgroundColor: '#E8F7F1' },
  percentText: { color: '#16805E', fontSize: 13, fontWeight: '800' },
  progressTrack: { height: 8, overflow: 'hidden', borderRadius: 5, backgroundColor: '#EDF1F5', marginTop: 13 },
  progressFill: { height: '100%', borderRadius: 5, backgroundColor: '#20A678' },
  routeSummary: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  summaryItem: { flexDirection: 'row', alignItems: 'center', marginRight: 19 },
  summaryText: { color: '#556C80', fontSize: 11, fontWeight: '700', marginLeft: 5 },
  refreshButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', marginLeft: 'auto', borderRadius: 11, backgroundColor: '#EDF5FB' },
  nextStopCard: { padding: 17, marginTop: 12, borderRadius: 18, backgroundColor: '#12395D' },
  nextStopTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nextStopLabel: { flexDirection: 'row', alignItems: 'center' },
  nextStopEyebrow: { color: '#D5E9F9', fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginLeft: 6 },
  riskBadge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  riskText: { fontSize: 9, fontWeight: '800' },
  nextStopName: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 12 },
  nextStopCode: { color: '#BBD8EE', fontSize: 10, marginTop: 4 },
  nextStopAddress: { color: '#E5F1FA', fontSize: 11, lineHeight: 17, marginTop: 10 },
  recommendation: { flexDirection: 'row', alignItems: 'center', marginTop: 13, paddingTop: 11, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.22)' },
  recommendationText: { flex: 1, color: '#D5E9F9', fontSize: 10, lineHeight: 15, marginLeft: 7 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 21, marginBottom: 10 },
  sectionTitle: { color: '#1C344B', fontSize: 15, fontWeight: '800' },
  sectionSubtitle: { color: '#8291A1', fontSize: 10, marginTop: 4 },
  resetButton: { minHeight: 32, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#EAF3FB' },
  resetButtonText: { color: '#1768A5', fontSize: 10, fontWeight: '800', marginLeft: 5 },
  mapCard: { height: 280, overflow: 'hidden', borderRadius: 18, backgroundColor: '#E8EEF3', borderWidth: 1, borderColor: '#DDE6ED' },
  map: { ...StyleSheet.absoluteFill },
  originMarker: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 16, backgroundColor: '#1768A5' },
  stopMarker: { width: 29, height: 29, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF', borderRadius: 15, backgroundColor: '#16805E' },
  stopMarkerText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  mapAttribution: { position: 'absolute', right: 7, bottom: 6, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.9)' },
  mapAttributionText: { color: '#536779', fontSize: 8 },
  mapLoading: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 7, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.95)' },
  mapLoadingText: { color: '#52687C', fontSize: 9, marginLeft: 6 },
  polylineError: { color: '#B54745', fontSize: 10, marginTop: 7 },
  warningCard: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, marginTop: 11, borderRadius: 12, backgroundColor: '#FFF8EA' },
  warningCopy: { flex: 1, marginLeft: 8 },
  warningTitle: { color: '#875A1D', fontSize: 11, fontWeight: '800' },
  warningText: { color: '#8C6D40', fontSize: 10, marginTop: 5 },
  stopList: { gap: 9 },
  stopCard: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EDF3' },
  stopNumber: { width: 29, height: 29, alignItems: 'center', justifyContent: 'center', marginTop: 1, borderRadius: 11, backgroundColor: '#EAF3FB' },
  stopNumberText: { color: '#1768A5', fontSize: 12, fontWeight: '800' },
  stopCopy: { flex: 1, minWidth: 0, marginHorizontal: 9 },
  stopTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  stopName: { flex: 1, color: '#304A61', fontSize: 12, fontWeight: '800' },
  riskBadgeSmall: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 7 },
  riskTextSmall: { fontSize: 8, fontWeight: '800' },
  stopCode: { color: '#8190A0', fontSize: 9, marginTop: 5 },
  stopAddress: { color: '#52687C', fontSize: 10, lineHeight: 15, marginTop: 6 },
  stopReason: { color: '#1768A5', fontSize: 9, lineHeight: 13, marginTop: 6 },
  reorderActions: { alignItems: 'center', gap: 4 },
  reorderButton: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#EDF5FB' },
  disabledReorderButton: { backgroundColor: '#F4F6F8' },
  loadingState: { minHeight: 140, alignItems: 'center', justifyContent: 'center', padding: 20 },
  loadingText: { color: '#8190A0', fontSize: 11, textAlign: 'center', marginTop: 10 },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 25, borderRadius: 16, backgroundColor: '#FFFFFF' },
  emptyTitle: { color: '#304A61', fontSize: 13, fontWeight: '800', marginTop: 9 },
  emptyText: { color: '#8998A6', fontSize: 10, textAlign: 'center', marginTop: 5 },
  methodNote: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 16, paddingHorizontal: 2 },
  methodText: { flex: 1, color: '#7D8D9A', fontSize: 9, lineHeight: 14, marginLeft: 7 },
});

export default ShipperSmartShift;
