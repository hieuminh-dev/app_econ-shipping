import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import MapView, { Marker, Region, UrlTile } from 'react-native-maps';
import {
  CustomerAddressResult,
  reverseGeocodeCustomerLocation,
  searchCustomerAddress,
} from '../../../../services/customerLocation.service';

interface AddressPickerModalProps {
  visible: boolean;
  initialAddress?: string;
  onClose: () => void;
  onSelect: (address: string) => void;
}

const DEFAULT_REGION: Region = {
  latitude: 10.7769,
  longitude: 106.7009,
  latitudeDelta: 0.045,
  longitudeDelta: 0.045,
};

const toRegion = ({ lat, long }: CustomerAddressResult): Region => ({
  latitude: lat,
  longitude: long,
  latitudeDelta: 0.012,
  longitudeDelta: 0.012,
});

const AddressPickerModal: React.FC<AddressPickerModalProps> = ({
  visible,
  initialAddress,
  onClose,
  onSelect,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [searchText, setSearchText] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<CustomerAddressResult | null>(null);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    setSelectedLocation(null);
    setSelectedAddress('');
    setSearchText(initialAddress || '');
    if (initialAddress?.trim()) {
      void searchAddress(initialAddress.trim());
    } else {
      mapRef.current?.animateToRegion(DEFAULT_REGION, 350);
    }
  }, [visible, initialAddress]);

  const focusLocation = (location: CustomerAddressResult) => {
    setSelectedLocation(location);
    setSelectedAddress(location.address);
    mapRef.current?.animateToRegion(toRegion(location), 450);
  };

  const searchAddress = async (query = searchText.trim()) => {
    if (!query) {
      setError('Nhập địa chỉ hoặc tên địa điểm cần tìm.');
      return;
    }
    setSearching(true);
    setError('');
    try {
      const location = await searchCustomerAddress(query);
      focusLocation(location);
      setSearchText(location.address);
    } catch (lookupError) {
      setError(lookupError instanceof Error ? lookupError.message : 'Không tìm thấy địa chỉ phù hợp.');
    } finally {
      setSearching(false);
    }
  };

  const useCurrentLocation = async () => {
    setLocating(true);
    setError('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setError('Hãy cấp quyền vị trí để chọn địa chỉ hiện tại.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const location = await reverseGeocodeCustomerLocation({
        lat: position.coords.latitude,
        long: position.coords.longitude,
      });
      focusLocation(location);
      setSearchText(location.address);
    } catch (locationError) {
      setError(locationError instanceof Error ? locationError.message : 'Không thể lấy vị trí hiện tại.');
    } finally {
      setLocating(false);
    }
  };

  const handleMapPress = (event: { nativeEvent: { coordinate: { latitude: number; longitude: number } } }) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    setSelectedLocation({
      lat: latitude,
      long: longitude,
      address: '',
      city: '',
      country: '',
      postalCode: '',
    });
    setSelectedAddress('');
    setError('');
  };

  const handleMarkerDrag = (event: { nativeEvent: { coordinate: { latitude: number; longitude: number } } }) => {
    handleMapPress(event);
  };

  const confirmAddress = async () => {
    if (!selectedLocation) {
      setError('Tìm địa chỉ hoặc chạm lên bản đồ để chọn vị trí trước.');
      return;
    }
    setConfirming(true);
    setError('');
    try {
      const address = selectedAddress.trim()
        ? selectedAddress
        : (await reverseGeocodeCustomerLocation(selectedLocation)).address;
      if (!address.trim()) throw new Error('Không xác định được địa chỉ tại vị trí đã chọn.');
      onSelect(address);
      onClose();
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'Không thể xác nhận địa chỉ.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityRole="button" style={styles.closeButton} onPress={onClose}>
            <Ionicons name="close" size={22} color="#29435A" />
          </TouchableOpacity>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Chọn địa chỉ nhận</Text>
            <Text style={styles.subtitle}>Tìm kiếm hoặc chạm đúng vị trí trên bản đồ</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="map" size={19} color="#1768A5" />
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={19} color="#8092A3" />
            <TextInput
              accessibilityLabel="Tìm địa chỉ trên bản đồ"
              value={searchText}
              onChangeText={setSearchText}
              onSubmitEditing={() => void searchAddress()}
              placeholder="Số nhà, đường, phường hoặc địa điểm"
              placeholderTextColor="#9AA9B6"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {searching ? <ActivityIndicator size="small" color="#1768A5" /> : null}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.searchButton}
            onPress={() => void searchAddress()}
            disabled={searching}
          >
            <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.currentLocationButton}
          onPress={() => void useCurrentLocation()}
          disabled={locating}
        >
          {locating
            ? <ActivityIndicator size="small" color="#1768A5" />
            : <Ionicons name="locate-outline" size={18} color="#1768A5" />}
          <Text style={styles.currentLocationText}>Dùng vị trí hiện tại</Text>
        </TouchableOpacity>

        <View style={styles.mapWrap}>
          {Platform.OS === 'web' ? (
            <View style={styles.webMapNotice}>
              <Ionicons name="phone-portrait-outline" size={30} color="#1768A5" />
              <Text style={styles.webMapText}>Mở bản đồ chọn điểm trên ứng dụng iOS hoặc Android.</Text>
            </View>
          ) : (
            <MapView
              ref={mapRef}
              initialRegion={DEFAULT_REGION}
              mapType="none"
              style={styles.map}
              onPress={handleMapPress}
              onLongPress={handleMapPress}
            >
              <UrlTile
                urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maximumZ={19}
                tileSize={256}
              />
              {selectedLocation ? (
                <Marker
                  coordinate={{ latitude: selectedLocation.lat, longitude: selectedLocation.long }}
                  draggable
                  onDragEnd={handleMarkerDrag}
                  title="Vị trí nhận hàng"
                  description="Kéo ghim để chỉnh vị trí chính xác"
                />
              ) : null}
            </MapView>
          )}
          {Platform.OS !== 'web' ? (
            <View pointerEvents="none" style={styles.attribution}>
              <Text style={styles.attributionText}>© OpenStreetMap contributors</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.footer}>
          <View style={styles.selectedAddress}>
            <Ionicons name="location" size={18} color="#1768A5" />
            <Text style={styles.selectedAddressText} numberOfLines={2}>
              {selectedAddress || (selectedLocation
                ? 'Đã chọn điểm trên bản đồ · xác nhận để lấy địa chỉ'
                : 'Chưa chọn vị trí')}
            </Text>
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.confirmButton, (!selectedLocation || confirming) && styles.confirmButtonDisabled]}
            onPress={() => void confirmAddress()}
            disabled={!selectedLocation || confirming}
          >
            {confirming
              ? <ActivityIndicator color="#FFFFFF" />
              : <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />}
            <Text style={styles.confirmText}>Dùng địa chỉ này</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F4F7FB' },
  header: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5ECF2',
  },
  closeButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F8' },
  headerCopy: { flex: 1, marginLeft: 12 },
  title: { color: '#203B53', fontSize: 16, fontWeight: '800' },
  subtitle: { color: '#8393A2', fontSize: 10, marginTop: 4 },
  headerIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FB' },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 13 },
  searchBox: { minHeight: 47, flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 13, borderWidth: 1, borderColor: '#E0E8EF', backgroundColor: '#FFFFFF' },
  searchInput: { flex: 1, color: '#29435A', fontSize: 12, paddingVertical: 9, paddingHorizontal: 9 },
  searchButton: { width: 47, height: 47, alignItems: 'center', justifyContent: 'center', marginLeft: 8, borderRadius: 13, backgroundColor: '#1768A5' },
  currentLocationButton: { minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, marginHorizontal: 16, marginTop: 9, marginBottom: 10, borderRadius: 12, backgroundColor: '#EAF3FB' },
  currentLocationText: { color: '#1768A5', fontSize: 11, fontWeight: '700', marginLeft: 7 },
  mapWrap: { flex: 1, marginHorizontal: 12, overflow: 'hidden', borderRadius: 18, backgroundColor: '#E7EDF2' },
  map: { flex: 1 },
  attribution: { position: 'absolute', right: 7, bottom: 7, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.9)' },
  attributionText: { color: '#52687C', fontSize: 8 },
  webMapNotice: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, backgroundColor: '#EDF3F8' },
  webMapText: { color: '#52687C', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 12 },
  footer: { paddingHorizontal: 16, paddingTop: 13, paddingBottom: 12 },
  selectedAddress: { minHeight: 45, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EDF3' },
  selectedAddressText: { flex: 1, color: '#52687C', fontSize: 10, lineHeight: 15, marginLeft: 8 },
  errorText: { color: '#B54745', fontSize: 10, marginHorizontal: 2, marginTop: 8 },
  confirmButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 10, borderRadius: 13, backgroundColor: '#1768A5' },
  confirmButtonDisabled: { opacity: 0.5 },
  confirmText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', marginLeft: 7 },
});

export default AddressPickerModal;
