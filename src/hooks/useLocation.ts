// Custom hook for tracking user location
import { useEffect, useState, useCallback, useRef } from 'react';
import Geolocation, {
  GeolocationResponse,
  GeolocationError,
} from '@react-native-community/geolocation';
import { Platform, PermissionsAndroid } from 'react-native';
import { UserLocation } from '../types';

// Mock location: Slade, KY (Red River Gorge)
const MOCK_LOCATION: UserLocation = {
  coords: {
    latitude: 37.7775,
    longitude: -83.6342,
    altitude: 300, // ~1000ft elevation
  },
  heading: 0,
  accuracy: 5,
};

interface UseLocationOptions {
  enableHighAccuracy?: boolean;
  watchHeading?: boolean;
  distanceFilter?: number; // minimum distance (meters) before updates
  mockLocation?: boolean; // Use mock location at Slade, KY
}

interface UseLocationResult {
  location: UserLocation | null;
  error: string | null;
  loading: boolean;
  requestPermission: () => Promise<boolean>;
  refreshLocation: () => void;
}

export function useLocation(options: UseLocationOptions = {}): UseLocationResult {
  const {
    enableHighAccuracy = true,
    distanceFilter = 10,
    mockLocation = false,
  } = options;

  const [realLocation, setRealLocation] = useState<UserLocation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const watchIdRef = useRef<number | null>(null);
  const mockLocationRef = useRef(mockLocation);
  
  // Update ref when mockLocation changes (doesn't trigger re-render of GPS effect)
  useEffect(() => {
    mockLocationRef.current = mockLocation;
  }, [mockLocation]);

  // Compute the location to return based on mock setting
  const location = mockLocation ? MOCK_LOCATION : realLocation;
  const isLoading = mockLocation ? false : loading;

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'ios') {
      Geolocation.requestAuthorization(
        () => {}, // success callback
        () => {}  // error callback
      );
      return true;
    }

    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: 'HikAR Location Permission',
            message:
              'HikAR needs access to your location to show nearby points of interest in AR.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn('Location permission error:', err);
        return false;
      }
    }

    return false;
  }, []);

  const handleLocationUpdate = useCallback((position: GeolocationResponse) => {
    const { coords } = position;
    setRealLocation({
      coords: {
        latitude: coords.latitude,
        longitude: coords.longitude,
        altitude: coords.altitude ?? undefined,
      },
      heading: coords.heading ?? null,
      accuracy: coords.accuracy,
    });
    setLoading(false);
    setError(null);
  }, []);

  const handleLocationError = useCallback((err: GeolocationError) => {
    // Only set error if not using mock location
    if (!mockLocationRef.current) {
      setError(err.message);
    }
    setLoading(false);
    console.error('Location error:', err);
  }, []);

  const refreshLocation = useCallback(() => {
    if (mockLocationRef.current) {
      return; // No refresh needed for mock location
    }
    setLoading(true);
    Geolocation.getCurrentPosition(
      handleLocationUpdate,
      handleLocationError,
      {
        enableHighAccuracy,
        timeout: 15000,
        maximumAge: 10000,
      }
    );
  }, [enableHighAccuracy, handleLocationUpdate, handleLocationError]);

  // GPS watching - runs once on mount, doesn't depend on mockLocation
  useEffect(() => {
    const startWatching = async () => {
      const hasPermission = await requestPermission();
      if (!hasPermission) {
        if (!mockLocationRef.current) {
          setError('Location permission denied');
        }
        setLoading(false);
        return;
      }

      // Get initial position
      Geolocation.getCurrentPosition(
        handleLocationUpdate,
        handleLocationError,
        {
          enableHighAccuracy,
          timeout: 15000,
          maximumAge: 10000,
        }
      );

      // Watch position updates
      watchIdRef.current = Geolocation.watchPosition(
        handleLocationUpdate,
        handleLocationError,
        {
          enableHighAccuracy,
          distanceFilter,
          interval: 5000,
          fastestInterval: 2000,
        }
      );
    };

    startWatching();

    return () => {
      if (watchIdRef.current !== null) {
        Geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [
    enableHighAccuracy,
    distanceFilter,
    requestPermission,
    handleLocationUpdate,
    handleLocationError,
  ]);

  return {
    location,
    error: mockLocation ? null : error,
    loading: isLoading,
    requestPermission,
    refreshLocation,
  };
}

export default useLocation;
