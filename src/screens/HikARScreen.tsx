// Main HikAR Screen with AR View
import React, { useState, useCallback, useRef } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, StatusBar, Platform } from 'react-native';
import { GestureHandlerRootView, PinchGestureHandler, State } from 'react-native-gesture-handler';
import type { PinchGestureHandlerGestureEvent } from 'react-native-gesture-handler';
import { ViroARSceneNavigator } from '@reactvision/react-viro';
import { HikARScene } from '../components/AR';
import { POIDetailModal, LoadingOverlay, SettingsModal, SettingsState, ErrorBoundary } from '../components/UI';
import { useLocation } from '../hooks/useLocation';
import { useCompass } from '../hooks/useCompass';
import { PointOfInterest } from '../types';

const HikARScreen: React.FC = () => {
  // Settings state with defaults - defined first so it can be used by useLocation
  const [settings, setSettings] = useState<SettingsState>({
    showCompass: true,
    showDebug: true,
    mockLocation: true, // Default to mock location for testing
    maxRenderDistance: 16093, // ~10 miles default
    enabledCategories: new Set(['attraction', 'trail', 'facility', 'safety', 'business']),
    enabledTypes: new Set([
      'viewpoint', 'summit', 'arch', 'waterfall', 'cave', 'climbing',
      'trailhead', 'junction',
      'parking', 'restroom', 'shelter', 'campsite', 'picnic', 'ranger_station',
      'hazard', 'water_source',
      'restaurant', 'shop', 'store',
    ]),
  });

  const { location, error, loading } = useLocation({
    enableHighAccuracy: true,
    distanceFilter: 5,
    mockLocation: settings.mockLocation,
  });

  const { heading: compassHeading } = useCompass(100); // Update every 100ms

  const [selectedPOI, setSelectedPOI] = useState<PointOfInterest | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1.5);
  const [settingsVisible, setSettingsVisible] = useState(false);
  
  // Pinch zoom base scale
  const baseZoom = useRef<number>(1);

  const handlePinchGesture = useCallback((event: PinchGestureHandlerGestureEvent) => {
    if (event.nativeEvent.state === State.ACTIVE) {
      const newZoom = Math.min(Math.max(baseZoom.current * event.nativeEvent.scale, 0.5), 3);
      setZoomLevel(newZoom);
    } else if (event.nativeEvent.state === State.END || event.nativeEvent.state === State.CANCELLED) {
      baseZoom.current = zoomLevel;
    }
  }, [zoomLevel]);

  const handleZoomIn = useCallback(() => {
    setZoomLevel((prev) => {
      const newZoom = Math.min(prev + 0.25, 3);
      baseZoom.current = newZoom;
      return newZoom;
    });
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel((prev) => {
      const newZoom = Math.max(prev - 0.25, 0.5);
      baseZoom.current = newZoom;
      return newZoom;
    });
  }, []);

  const handlePOISelect = useCallback((poi: PointOfInterest) => {
    setSelectedPOI(poi);
    setModalVisible(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalVisible(false);
    setSelectedPOI(null);
  }, []);

  // Convert heading to cardinal direction
  const getCardinalDirection = (heading: number): string => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(heading / 45) % 8;
    return directions[index];
  };

  // Show loading state while getting location
  if (loading) {
    return (
      <GestureHandlerRootView style={styles.container}>
        <LoadingOverlay
          message="Initializing HikAR"
          subMessage="Getting your location..."
        />
      </GestureHandlerRootView>
    );
  }

  // Show error if location unavailable
  if (error) {
    return (
      <GestureHandlerRootView style={styles.container}>
        <LoadingOverlay
          message="Location Required"
          subMessage={`HikAR needs your location to show nearby points of interest.\n\n${error}`}
        />
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <PinchGestureHandler onGestureEvent={handlePinchGesture} onHandlerStateChange={handlePinchGesture}>
        <View style={styles.container}>
          {/* AR Scene */}
          <ErrorBoundary>
            <ViroARSceneNavigator
              autofocus
              initialScene={{
                scene: HikARScene as any,
              }}
              viroAppProps={{
                userLocation: location?.coords || null,
                userHeading: location?.heading || 0,
                onPOISelect: handlePOISelect,
                maxDistance: settings.maxRenderDistance,
                zoomLevel: zoomLevel,
                enabledTypes: settings.enabledTypes,
              }}
              style={styles.arView}
            />
          </ErrorBoundary>

          {/* POI Detail Modal */}
          <POIDetailModal
            poi={selectedPOI}
            visible={modalVisible}
            onClose={handleCloseModal}
          />

          {/* Zoom Controls */}
          <View style={styles.zoomControls}>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
              <Text style={styles.zoomButtonText}>-</Text>
            </TouchableOpacity>
            <Text style={styles.zoomLabel}>{Math.round(zoomLevel * 100)}%</Text>
            <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
              <Text style={styles.zoomButtonText}>+</Text>
            </TouchableOpacity>
          </View>

          {/* Compass */}
          {settings.showCompass && (
            <View style={styles.compassContainer}>
              <View style={styles.compassCircle}>
                <Text
                  style={[
                    styles.compassArrow,
                    { transform: [{ rotate: `${-compassHeading}deg` }] }
                  ]}
                >
                  ↑
                </Text>
              </View>
            </View>
          )}

          {/* Debug Overlay */}
          {settings.showDebug && (
            <View style={styles.debugOverlay}>
              <Text style={styles.debugText}>Heading: {compassHeading}° {getCardinalDirection(compassHeading)}</Text>
              <Text style={styles.debugText}>
                Lat: {location?.coords?.latitude?.toFixed(5) ?? 'N/A'}
              </Text>
              <Text style={styles.debugText}>
                Lng: {location?.coords?.longitude?.toFixed(5) ?? 'N/A'}
              </Text>
              <Text style={styles.debugText}>
                Alt: {location?.coords?.altitude?.toFixed(0) ?? 'N/A'}m
              </Text>
              <Text style={styles.debugText}>
                Accuracy: {location?.accuracy?.toFixed(0) ?? 'N/A'}m
              </Text>
              <Text style={styles.debugText}>Zoom: {(zoomLevel * 100).toFixed(0)}%</Text>
            </View>
          )}

          {/* Settings Button */}
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={() => setSettingsVisible(true)}
          >
            <Text style={styles.settingsIcon}>⚙</Text>
          </TouchableOpacity>

          {/* Settings Modal */}
          <SettingsModal
            visible={settingsVisible}
            onClose={() => setSettingsVisible(false)}
            settings={settings}
            onSettingsChange={setSettings}
          />
        </View>
      </PinchGestureHandler>
    </GestureHandlerRootView>
  );
};


// Status bar height for positioning
const STATUSBAR_HEIGHT = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 44;
const TOP_OFFSET = STATUSBAR_HEIGHT + 12;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  arView: {
    flex: 1,
  },
  zoomControls: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 25,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  zoomButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
  },
  zoomButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  zoomLabel: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
    marginHorizontal: 8,
    minWidth: 45,
    textAlign: 'center',
  },
  compassContainer: {
    position: 'absolute',
    top: TOP_OFFSET,
    right: 24,
    zIndex: 10,
  },
  compassCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2196F3',
  },
  compassArrow: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#D32F2F',
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
    lineHeight: 34,
  },
  debugOverlay: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    padding: 10,
    minWidth: 140,
  },
  debugText: {
    color: '#0f0',
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
  settingsButton: {
    position: 'absolute',
    top: TOP_OFFSET,
    left: 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#2196F3',
  },
  settingsIcon: {
    fontSize: 24,
    color: '#333',
  },
});

export default HikARScreen;
