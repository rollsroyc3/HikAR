import { useCallback, useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation, {
  GeolocationError,
  GeolocationResponse,
} from '@react-native-community/geolocation';
import { UserFix } from '../types';

export const MOCK_FIX: UserFix = {
  latitude: 37.824828,
  longitude: -83.618233,
  accuracyMeters: 6,
  altitudeMeters: 340,
  timestamp: Date.now(),
};

interface UseLocationOptions {
  mockLocation: boolean;
  enabled?: boolean;
}

export function useLocation({ mockLocation, enabled = true }: UseLocationOptions) {
  const [fix, setFix] = useState<UserFix | null>(mockLocation ? MOCK_FIX : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!mockLocation);
  const watchId = useRef<number | null>(null);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location for trail labels',
          message: 'HikAR uses GPS to place nearby arches, overlooks, and trailheads.',
          buttonPositive: 'Allow',
          buttonNegative: 'Deny',
        },
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    }
    Geolocation.requestAuthorization();
    return true;
  }, []);

  const applyPosition = useCallback((position: GeolocationResponse) => {
    setFix({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracyMeters: position.coords.accuracy,
      altitudeMeters: position.coords.altitude ?? undefined,
      speedMps: position.coords.speed ?? undefined,
      timestamp: position.timestamp,
    });
    setError(null);
    setLoading(false);
  }, []);

  const applyError = useCallback((err: GeolocationError) => {
    setError(err.message);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    if (mockLocation) {
      setFix({ ...MOCK_FIX, timestamp: Date.now() });
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      const ok = await requestPermission();
      if (!ok) {
        if (!cancelled) {
          setError('Location permission denied');
          setLoading(false);
        }
        return;
      }
      Geolocation.getCurrentPosition(applyPosition, applyError, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      });
      watchId.current = Geolocation.watchPosition(applyPosition, applyError, {
        enableHighAccuracy: true,
        distanceFilter: 4,
        interval: 3000,
        fastestInterval: 1500,
      });
    })();

    return () => {
      cancelled = true;
      if (watchId.current != null) {
        Geolocation.clearWatch(watchId.current);
        watchId.current = null;
      }
    };
  }, [enabled, mockLocation, requestPermission, applyPosition, applyError]);

  return { fix, error, loading };
}
