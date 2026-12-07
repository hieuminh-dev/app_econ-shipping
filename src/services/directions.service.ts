import axios from 'axios';
import { API_BASE_URL } from '../config/api.config';
import { getAuthToken } from '../config/auth.config';

interface Coordinates {
  lat: number;
  long: number;
}

interface ShipperRoute {
  distanceMeters: number;
  durationSeconds: number;
  polylines: string[];
  recommended: boolean;
}

interface DirectionsResponse {
  routes: ShipperRoute[];
}

interface RouteInfo {
  distance: {
    text: string;
    value: number;
  };
  duration: {
    text: string;
    value: number;
  };
  polylinePoints: { latitude: number; longitude: number }[];
}

const decodeFlexiblePolyline = (encoded: string) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let index = 0;

  const decodeUnsignedValue = () => {
    let value = 0;
    let shift = 0;

    while (index < encoded.length && shift <= 50) {
      const digit = alphabet.indexOf(encoded[index++]);
      if (digit < 0) {
        throw new Error('Dữ liệu tuyến đường có polyline không hợp lệ');
      }

      value += (digit & 0x1f) * 2 ** shift;
      if ((digit & 0x20) === 0) {
        return value;
      }
      shift += 5;
    }

    throw new Error('Dữ liệu tuyến đường bị thiếu hoặc vượt giới hạn');
  };

  const decodeSignedValue = () => {
    const value = decodeUnsignedValue();
    return value % 2 === 1 ? -((value + 1) / 2) : value / 2;
  };

  if (decodeUnsignedValue() !== 1) {
    throw new Error('Phiên bản polyline tuyến đường không được hỗ trợ');
  }

  const header = decodeUnsignedValue();
  const precision = header & 0x0f;
  const thirdDimension = (header >> 4) & 0x07;
  const factor = 10 ** precision;
  const coordinates: { latitude: number; longitude: number }[] = [];
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    latitude += decodeSignedValue();
    longitude += decodeSignedValue();

    const point = {
      latitude: latitude / factor,
      longitude: longitude / factor,
    };
    if (point.latitude < -90 || point.latitude > 90 ||
        point.longitude < -180 || point.longitude > 180) {
      throw new Error('Tọa độ tuyến đường nằm ngoài phạm vi hợp lệ');
    }
    coordinates.push(point);

    if (thirdDimension !== 0) {
      decodeSignedValue();
    }
  }

  if (coordinates.length < 2) {
    throw new Error('Tuyến đường trả về không đủ điểm để hiển thị');
  }
  return coordinates;
};

export const decodeRoutePolylines = (polylines: string[]) => {
  const coordinates: { latitude: number; longitude: number }[] = [];

  polylines.forEach((polyline) => {
    const section = decodeFlexiblePolyline(polyline);
    const firstPoint = section[0];
    const lastPoint = coordinates[coordinates.length - 1];
    const startsAtLastPoint = lastPoint &&
      Math.abs(lastPoint.latitude - firstPoint.latitude) < 0.000001 &&
      Math.abs(lastPoint.longitude - firstPoint.longitude) < 0.000001;
    coordinates.push(...section.slice(startsAtLastPoint ? 1 : 0));
  });

  if (coordinates.length < 2) {
    throw new Error('Tuyến đường trả về không đủ điểm để hiển thị');
  }
  return coordinates;
};

const formatDistance = (meters: number) =>
  meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;

const formatDuration = (seconds: number) => {
  const totalMinutes = Math.ceil(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours} giờ ${minutes} phút` : `${totalMinutes} phút`;
};

export const getDirections = async (
  origin: Coordinates,
  destination: Coordinates
): Promise<RouteInfo> => {
  if (![origin.lat, origin.long, destination.lat, destination.long].every(Number.isFinite)) {
    throw new Error('Vị trí bắt đầu hoặc điểm đến không hợp lệ');
  }

  const token = await getAuthToken();
  if (!token) {
    throw new Error('Vui lòng đăng nhập để tìm tuyến đường');
  }

  try {
    const response = await axios.get<DirectionsResponse>(
      `${API_BASE_URL}/shipper/map/directions`,
      {
        params: {
          originLat: origin.lat,
          originLong: origin.long,
          destinationLat: destination.lat,
          destinationLong: destination.long,
        },
        headers: { Authorization: `Bearer ${token}` },
        timeout: 20000,
      }
    );

    const routes = response.data.routes;
    const route = routes?.find((candidate) => candidate.recommended) || routes?.[0];
    if (!route || !Array.isArray(route.polylines) || route.polylines.length === 0 ||
        !Number.isFinite(route.distanceMeters) || !Number.isFinite(route.durationSeconds)) {
      throw new Error('Máy chủ không trả về tuyến đường hợp lệ');
    }

    return {
      distance: {
        text: formatDistance(route.distanceMeters),
        value: route.distanceMeters,
      },
      duration: {
        text: formatDuration(route.durationSeconds),
        value: route.durationSeconds,
      },
      polylinePoints: decodeRoutePolylines(route.polylines),
    };
  } catch (error) {
    if (axios.isAxiosError<{ error?: string }>(error)) {
      throw new Error(error.response?.data?.error || 'Không thể tìm tuyến đường. Kiểm tra kết nối và thử lại.');
    }
    throw error instanceof Error ? error : new Error('Không thể tìm tuyến đường');
  }
};
