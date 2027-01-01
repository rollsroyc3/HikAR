import { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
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

const INITIAL_GPS_WAIT_MS = 5000;
const FALLBACK_RETRY_MS = 10000;

interface UseLocationOptions {
  mockLocation: boolean;
  enabled?: boolean;
}

export function useLocation({
  mockLocation,
  enabled = true,
}: UseLocationOptions) {
  const [fix, setFix] = useState<UserFix | null>(
    mockLocation ? MOCK_FIX : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!mockLocation);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location for trail labels',
          message:
            'HikAR uses GPS to place nearby arches, overlooks, and trailheads.',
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
    let started = false;
    let hasFix = false;
    let watchReceived = false;
    let watchFailed = false;
    let fallbackPending = false;
    let active =
      AppState.currentState !== 'background' &&
      AppState.currentState !== 'inactive';
    let watchId: number | null = null;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const clearFallbackTimer = () => {
      if (fallbackTimer != null) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const receivePosition = (position: GeolocationResponse) => {
      if (cancelled) {
        return;
      }
      hasFix = true;
      clearFallbackTimer();
      applyPosition(position);
    };

    const scheduleFallback = (delay: number) => {
      clearFallbackTimer();
      if (!cancelled && active && !hasFix) {
        fallbackTimer = setTimeout(requestFallback, delay);
      }
    };

    // Indoors, GPS can take a long time. Use a recent or current network
    // location for the first fix while the high-accuracy watcher keeps running.
    function requestFallback() {
      fallbackTimer = null;
      if (cancelled || !active || hasFix || fallbackPending) {
        return;
      }
      fallbackPending = true;
      Geolocation.getCurrentPosition(
        position => {
          fallbackPending = false;
          if (!cancelled && !hasFix) {
            receivePosition(position);
            if (watchFailed) {
              stopWatch();
              startWatch();
            }
          }
        },
        err => {
          fallbackPending = false;
          if (!cancelled && !hasFix) {
            applyError(err);
            scheduleFallback(FALLBACK_RETRY_MS);
          }
        },
        {
          enableHighAccuracy: false,
          timeout: FALLBACK_RETRY_MS,
          maximumAge: 60000,
        },
      );
    }

    const startWatch = () => {
      watchFailed = false;
      watchId = Geolocation.watchPosition(
        position => {
          if (!cancelled) {
            watchReceived = true;
            receivePosition(position);
          }
        },
        err => {
          if (!cancelled) {
            watchFailed = true;
            applyError(err);
          }
        },
        {
          enableHighAccuracy: true,
          distanceFilter: 4,
          interval: 3000,
          fastestInterval: 1500,
        },
      );
    };

    const stopWatch = () => {
      if (watchId != null) {
        Geolocation.clearWatch(watchId);
        watchId = null;
      }
    };

    const requestGps = () => {
      Geolocation.getCurrentPosition(
        receivePosition,
        err => {
          if (!cancelled && !hasFix) {
            applyError(err);
            clearFallbackTimer();
            requestFallback();
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 5000,
        },
      );
    };

    const startTracking = () => {
      started = true;
      requestGps();
      startWatch();
      scheduleFallback(INITIAL_GPS_WAIT_MS);
    };

    let permissionDenied = false;
    (async () => {
      const ok = await requestPermission();
      if (cancelled) {
        return;
      }
      if (!ok) {
        permissionDenied = true;
        setError('Location permission denied');
        setLoading(false);
        return;
      }
      startTracking();
    })();

    const subscription = AppState.addEventListener('change', state => {
      const wasActive = active;
      active = state === 'active';
      if (!active) {
        clearFallbackTimer();
        return;
      }
      if (wasActive || cancelled) {
        return;
      }
      if (!started) {
        if (permissionDenied && Platform.OS === 'android') {
          PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          )
            .then(granted => {
              if (granted && !cancelled && !started) {
                permissionDenied = false;
                startTracking();
              }
            })
            .catch(() => undefined);
        }
        return;
      }

      // Android may leave the watcher stopped if location was disabled at startup.
      if (watchFailed || !watchReceived) {
        stopWatch();
        startWatch();
        requestGps();
      }
      if (!hasFix) {
        clearFallbackTimer();
        requestFallback();
      }
    });

    return () => {
      cancelled = true;
      clearFallbackTimer();
      subscription.remove();
      stopWatch();
    };
  }, [enabled, mockLocation, requestPermission, applyPosition, applyError]);

  return { fix, error, loading };
}
