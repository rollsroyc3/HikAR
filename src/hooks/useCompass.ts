// Custom hook for tracking device compass heading
// Uses Expo DeviceMotion for rotation-based heading
import { useEffect, useState, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { DeviceMotion } from 'expo-sensors';

interface UseCompassResult {
  heading: number; // 0-360 degrees, 0 = North
  error: string | null;
}

// Smoothing factor: lower = smoother but more lag (0.05-0.2 recommended)
const SMOOTHING_FACTOR = 0.06;

export function useCompass(updateInterval: number = 100): UseCompassResult {
  const [heading, setHeading] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const smoothedHeading = useRef<number>(0);
  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const isActive = useRef<boolean>(true);

  useEffect(() => {
    const startListening = async () => {
      try {
        if (!isActive.current) return;
        
        console.log('[Compass] Starting DeviceMotion...');
        
        // Check if DeviceMotion is available
        const isAvailable = await DeviceMotion.isAvailableAsync();
        console.log('[Compass] DeviceMotion available:', isAvailable);
        
        if (!isAvailable) {
          setError('DeviceMotion not available');
          return;
        }

        if (!isActive.current) return;

        // Set update interval
        DeviceMotion.setUpdateInterval(updateInterval);

        // Subscribe to device motion updates
        subscriptionRef.current = DeviceMotion.addListener((data) => {
          if (!isActive.current) return;
          
          if (data.rotation) {
            // rotation.alpha is the compass heading (rotation around z-axis)
            // It's in radians, pointing to magnetic north
            const alpha = data.rotation.alpha;
            
            // Convert radians to degrees
            let degrees = alpha * (180 / Math.PI);
            
            // Normalize to 0-360
            degrees = (360 - degrees) % 360;
            if (degrees < 0) degrees += 360;

            // Apply low-pass filter for smoothing
            // Handle wrap-around at 0/360 boundary
            let diff = degrees - smoothedHeading.current;
            if (diff > 180) diff -= 360;
            if (diff < -180) diff += 360;
            
            smoothedHeading.current += diff * SMOOTHING_FACTOR;
            
            // Normalize smoothed value
            if (smoothedHeading.current < 0) smoothedHeading.current += 360;
            if (smoothedHeading.current >= 360) smoothedHeading.current -= 360;

            setHeading(Math.round(smoothedHeading.current));
            setError(null);
          }
        });
        
        console.log('[Compass] DeviceMotion subscription active');
      } catch (err) {
        console.error('[Compass] Error:', err);
        if (isActive.current) {
          setError('Compass unavailable');
        }
      }
    };

    const stopListening = () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
        console.log('[Compass] DeviceMotion subscription stopped');
      }
    };

    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        console.log('[Compass] App active, resuming...');
        isActive.current = true;
        startListening();
      } else {
        console.log('[Compass] App inactive, pausing...');
        isActive.current = false;
        stopListening();
      }
    };

    // Subscribe to app state changes
    const appStateSubscription = AppState.addEventListener('change', handleAppStateChange);
    
    // Start listening
    startListening();

    return () => {
      isActive.current = false;
      stopListening();
      appStateSubscription.remove();
    };
  }, [updateInterval]);

  return { heading, error };
}

export default useCompass;
