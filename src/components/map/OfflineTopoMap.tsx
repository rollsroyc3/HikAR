import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSwipeDismiss } from '../../gestures/useSwipeDismiss';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  mapHudLayout,
  normalizeMapBearing,
  resolveCarHudPress,
} from '../../map/mapHud';
import {
  CarPinIcon,
  NorthCompassIcon,
  RecenterIcon,
} from '../icons/MapHudIcons';
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
} from '@maplibre/maplibre-react-native';
import {
  LatLon,
  ParkPack,
  PoiCategory,
  PointOfInterest,
} from '../../types';
import { buildContours, buildHillshadePolygons } from '../../geo/contours';
import { destinationPoint, distanceMeters } from '../../geo/haversine';
import { resolveElevation, usesRidgeElevation } from '../../geo/dem';
import { formatDistance, formatElevationDelta } from '../../geo/units';
import { UnitsSystem } from '../../types';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CarPin } from '../../storage/settings';
import {
  buildMapStyle,
  MAP_MODES,
  mapAttribution,
  MapMode,
  showsOfflineTerrain,
} from '../../map/styles';

interface OfflineTopoMapProps {
  pack: ParkPack;
  user: LatLon | null;
  headingDeg: number;
  pois: PointOfInterest[];
  enabledCategories: Set<PoiCategory>;
  carPin: CarPin | null;
  mapMode: MapMode;
  focus?: LatLon | null;
  selectedPoi?: PointOfInterest | null;
  userElevationM?: number;
  units?: UnitsSystem;
  onMapModeChange: (mode: MapMode) => void;
  onSelectPoi: (poi: PointOfInterest) => void;
  onClearSelection?: () => void;
  onOpenDetails?: (poi: PointOfInterest) => void;
  onDropCar: () => void;
  onClearCar: () => void;
  onClose: () => void;
  offlineTopoReady?: boolean;
  offlineDownloadLabel?: string | null;
  onDownloadOfflineTopo?: () => void;
}

export function OfflineTopoMap({
  pack,
  user,
  headingDeg,
  pois,
  enabledCategories,
  carPin,
  mapMode,
  focus,
  selectedPoi = null,
  userElevationM,
  units = 'imperial',
  onMapModeChange,
  onSelectPoi,
  onClearSelection,
  onOpenDetails,
  onDropCar,
  onClearCar,
  onClose,
  offlineTopoReady = false,
  offlineDownloadLabel = null,
  onDownloadOfflineTopo,
}: OfflineTopoMapProps) {
  const insets = useSafeAreaInsets();
  const hud = mapHudLayout(insets, Boolean(selectedPoi));
  const cameraRef = useRef<CameraRef>(null);
  const ignoreMapPressUntil = useRef(0);
  const mapCenterRef = useRef<[number, number]>([
    (focus ?? user ?? pack.manifest.center).longitude,
    (focus ?? user ?? pack.manifest.center).latitude,
  ]);
  const [bearingDeg, setBearingDeg] = useState(0);
  const [focusedOnCar, setFocusedOnCar] = useState(false);
  const renderCachedTopo =
    offlineTopoReady && (mapMode === 'offline-topo' || mapMode === 'usgs-topo');
  const mapStyle = useMemo(
    () => buildMapStyle(renderCachedTopo ? 'usgs-topo' : mapMode),
    [mapMode, renderCachedTopo],
  );
  const hillshade = useMemo(() => buildHillshadePolygons(pack.dem), [pack.dem]);
  const contours = useMemo(
    () => buildContours(pack.dem, pack.map.contourIntervalMeters),
    [pack.dem, pack.map.contourIntervalMeters],
  );
  const viewCone = useMemo(() => {
    if (!user) {
      return null;
    }
    const left = destinationPoint(user, 900, headingDeg - 28);
    const right = destinationPoint(user, 900, headingDeg + 28);
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'Polygon' as const,
            coordinates: [
              [
                [user.longitude, user.latitude],
                [left.longitude, left.latitude],
                [right.longitude, right.latitude],
                [user.longitude, user.latitude],
              ],
            ],
          },
        },
      ],
    };
  }, [user, headingDeg]);

  const center = focus ?? user ?? pack.manifest.center;
  const offlineTerrain = showsOfflineTerrain(mapMode) && !renderCachedTopo;
  const visiblePois = pois.filter((poi) => enabledCategories.has(poi.category));
  const orderedPois = selectedPoi
    ? [
        ...visiblePois.filter((poi) => poi.id !== selectedPoi.id),
        ...visiblePois.filter((poi) => poi.id === selectedPoi.id),
      ]
    : visiblePois;

  useEffect(() => {
    if (!selectedPoi) {
      return;
    }
    cameraRef.current?.easeTo({
      center: [selectedPoi.longitude, selectedPoi.latitude],
      duration: 450,
    });
  }, [selectedPoi]);

  useEffect(() => {
    if (!carPin) {
      setFocusedOnCar(false);
    }
  }, [carPin]);

  const moveCamera = (center: [number, number], extra?: { bearing?: number }) => {
    cameraRef.current?.easeTo({
      center,
      duration: 380,
      ...extra,
    });
  };

  const onCarPress = () => {
    const action = resolveCarHudPress(Boolean(carPin), focusedOnCar);
    if (action === 'drop') {
      onDropCar();
      return;
    }
    if (action === 'focus' && carPin) {
      moveCamera([carPin.longitude, carPin.latitude]);
      setFocusedOnCar(true);
      return;
    }
    onClearCar();
    setFocusedOnCar(false);
  };

  const selectedDistance =
    selectedPoi && user ? distanceMeters(user, selectedPoi) : null;
  const selectedElevationDelta =
    selectedPoi && userElevationM != null
      ? resolveElevation(
          pack.dem,
          selectedPoi,
          selectedPoi.elevationMeters,
          usesRidgeElevation(selectedPoi.category),
        ) - userElevationM
      : null;

  return (
    <View style={styles.container}>
      <Map
        style={styles.map}
        mapStyle={mapStyle}
        compass={false}
        onPress={() => {
          if (Date.now() < ignoreMapPressUntil.current) {
            return;
          }
          onClearSelection?.();
        }}
        onRegionIsChanging={(event) => {
          setBearingDeg(normalizeMapBearing(event.nativeEvent.bearing));
          mapCenterRef.current = [
            event.nativeEvent.center[0],
            event.nativeEvent.center[1],
          ];
        }}
        onRegionDidChange={(event) => {
          setBearingDeg(normalizeMapBearing(event.nativeEvent.bearing));
          mapCenterRef.current = [
            event.nativeEvent.center[0],
            event.nativeEvent.center[1],
          ];
          if (event.nativeEvent.userInteraction) {
            setFocusedOnCar(false);
          }
        }}
      >
        <Camera
          ref={cameraRef}
          initialViewState={{
            center: [center.longitude, center.latitude],
            zoom: pack.manifest.map.defaultZoom,
          }}
        />
        {offlineTerrain && (
          <>
            <GeoJSONSource id="hillshade" data={hillshade}>
              <Layer
                id="hillshade-fill"
                type="fill"
                paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.92 }}
              />
            </GeoJSONSource>
            <GeoJSONSource id="contours" data={contours}>
              <Layer
                id="contour-lines"
                type="line"
                paint={{ 'line-color': 'rgba(255,255,255,0.28)', 'line-width': 1 }}
              />
            </GeoJSONSource>
          </>
        )}
        {viewCone && (
          <GeoJSONSource id="view-cone" data={viewCone}>
            <Layer
              id="view-cone-fill"
              type="fill"
              paint={{ 'fill-color': '#F0B429', 'fill-opacity': 0.22 }}
            />
          </GeoJSONSource>
        )}
        {orderedPois.map((poi) => {
          const selected = selectedPoi?.id === poi.id;
          return (
            <Marker
              key={poi.id}
              id={poi.id}
              lngLat={[poi.longitude, poi.latitude]}
              anchor="bottom"
              onPress={() => {
                ignoreMapPressUntil.current = Date.now() + 350;
                onSelectPoi(poi);
              }}
            >
              <View style={styles.markerWrap}>
                {selected && (
                  <View style={styles.namePill}>
                    <Text style={styles.namePillText} numberOfLines={1}>
                      {poi.name}
                    </Text>
                  </View>
                )}
                <View style={[styles.pin, selected && styles.pinSelected]}>
                  {selected && <View style={styles.pinHalo} />}
                  <CategoryIcon category={poi.category} size={selected ? 18 : 14} />
                </View>
              </View>
            </Marker>
          );
        })}
        {user && (
          <Marker id="user" lngLat={[user.longitude, user.latitude]}>
            <View style={styles.userDot} />
          </Marker>
        )}
        {carPin && (
          <Marker id="car" lngLat={[carPin.longitude, carPin.latitude]}>
            <View style={styles.carPin}>
              <Text style={styles.carText}>CAR</Text>
            </View>
          </Marker>
        )}
      </Map>

      <View
        pointerEvents="box-none"
        style={[styles.modeBarWrap, { top: hud.modeBarTop }]}
      >
        <View style={styles.modeBar}>
          {MAP_MODES.map((mode) => {
            const active = mapMode === mode.id;
            return (
              <Pressable
                key={mode.id}
                onPress={() => onMapModeChange(mode.id)}
                style={[styles.modeChip, active && styles.modeChipOn]}
              >
                <Text style={[styles.modeText, active && styles.modeTextOn]}>
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        pointerEvents="box-none"
        style={[styles.rail, { top: hud.railTop, right: hud.railRight }]}
      >
        <Pressable
          accessibilityLabel="Reset map to north"
          style={styles.hudButton}
          onPress={() => moveCamera(mapCenterRef.current, { bearing: 0 })}
        >
          <NorthCompassIcon bearingDeg={bearingDeg} />
        </Pressable>
        <Pressable
          accessibilityLabel="Recenter on me"
          style={[styles.hudButton, !user && styles.hudButtonDisabled]}
          disabled={!user}
          onPress={() => {
            if (!user) {
              return;
            }
            setFocusedOnCar(false);
            moveCamera([user.longitude, user.latitude]);
          }}
        >
          <RecenterIcon color={user ? '#fff' : 'rgba(255,255,255,0.35)'} />
        </Pressable>
        <Pressable
          accessibilityLabel={carPin ? 'Focus or clear dropped car' : 'Drop car'}
          style={[styles.hudButton, carPin && styles.hudButtonActive]}
          onPress={onCarPress}
        >
          <CarPinIcon color={carPin ? '#F0B429' : '#fff'} />
        </Pressable>
        {carPin && (
          <Pressable
            accessibilityLabel="Clear dropped car"
            style={styles.clearChip}
            onPress={() => {
              onClearCar();
              setFocusedOnCar(false);
            }}
          >
            <Text style={styles.clearChipText}>Clear</Text>
          </Pressable>
        )}
      </View>

      {offlineDownloadLabel && onDownloadOfflineTopo && (
        <Pressable
          style={[styles.downloadPill, { top: hud.railTop }]}
          onPress={onDownloadOfflineTopo}
        >
          <Text style={styles.downloadPillText}>{offlineDownloadLabel}</Text>
        </Pressable>
      )}

      {selectedPoi && (
        <MapSelectedPoiCard
          poi={selectedPoi}
          distanceLabel={
            selectedDistance != null ? formatDistance(selectedDistance, units) : '—'
          }
          elevationLabel={
            selectedElevationDelta != null
              ? formatElevationDelta(selectedElevationDelta, units)
              : null
          }
          bottom={hud.selectedCardBottom}
          right={hud.selectedCardRight}
          onOpenDetails={() => onOpenDetails?.(selectedPoi)}
          onDismiss={() => onClearSelection?.()}
        />
      )}

      <Pressable
        style={[
          styles.cameraButton,
          { bottom: hud.cameraBottom, right: hud.cameraRight },
        ]}
        onPress={onClose}
      >
        <Text style={styles.cameraButtonText}>Camera</Text>
      </Pressable>
      <Text style={[styles.attrib, { bottom: hud.attributionBottom }]}>
        {mapAttribution(renderCachedTopo ? 'usgs-topo' : mapMode, pack.map.attribution)}
      </Text>
    </View>
  );
}

function MapSelectedPoiCard({
  poi,
  distanceLabel,
  elevationLabel,
  bottom,
  right,
  onOpenDetails,
  onDismiss,
}: {
  poi: PointOfInterest;
  distanceLabel: string;
  elevationLabel: string | null;
  bottom: number;
  right: number;
  onOpenDetails: () => void;
  onDismiss: () => void;
}) {
  const swipe = useSwipeDismiss(onDismiss);

  return (
    <Animated.View
      {...swipe.panHandlers}
      collapsable={false}
      style={[
        styles.selectedCard,
        {
          bottom,
          right,
          transform: [{ translateY: swipe.translateY }],
        },
      ]}
    >
      <View style={styles.selectedHandleHit}>
        <View style={styles.selectedHandle} />
      </View>
      <View style={styles.selectedRow}>
        <CategoryIcon category={poi.category} size={16} />
        <View style={styles.selectedCopy}>
          <Text style={styles.selectedName} numberOfLines={1}>
            {poi.name}
          </Text>
          <Text style={styles.selectedMeta} numberOfLines={1}>
            {distanceLabel}
            {elevationLabel ? ` · ${elevationLabel}` : ''}
          </Text>
        </View>
        <Pressable onPress={onOpenDetails}>
          <Text style={styles.selectedAction}>Details</Text>
        </Pressable>
        <Pressable onPress={onDismiss}>
          <Text style={styles.selectedDismiss}>Dismiss</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#1b2618',
  },
  map: {
    flex: 1,
  },
  modeBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  rail: {
    position: 'absolute',
    alignItems: 'center',
    gap: 10,
  },
  hudButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudButtonActive: {
    borderColor: '#F0B429',
    borderWidth: 2,
  },
  hudButtonDisabled: {
    opacity: 0.55,
  },
  clearChip: {
    backgroundColor: 'rgba(10,12,10,0.82)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearChipText: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 11,
  },
  cameraButton: {
    position: 'absolute',
    backgroundColor: 'rgba(10,12,10,0.55)',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 88,
    alignItems: 'center',
  },
  cameraButtonText: {
    color: '#fff',
    fontWeight: '700',
  },
  markerWrap: {
    alignItems: 'center',
  },
  namePill: {
    marginBottom: 4,
    maxWidth: 160,
    backgroundColor: 'rgba(10,12,10,0.88)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  namePillText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(10,12,10,0.88)',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinSelected: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderColor: '#F0B429',
    borderWidth: 3,
    zIndex: 4,
  },
  pinHalo: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#F0B429',
    opacity: 0.9,
  },
  selectedCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    minHeight: 56,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: 'rgba(10,12,10,0.9)',
  },
  selectedHandleHit: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  selectedHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectedCopy: {
    flex: 1,
  },
  selectedName: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  selectedMeta: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    marginTop: 2,
  },
  selectedAction: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 12,
  },
  selectedDismiss: {
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '700',
    fontSize: 12,
  },
  userDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#60A5FA',
    borderWidth: 2,
    borderColor: '#fff',
  },
  carPin: {
    backgroundColor: '#F0B429',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  carText: {
    color: '#1a1404',
    fontSize: 10,
    fontWeight: '800',
  },
  modeBar: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  modeChip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modeChipOn: {
    backgroundColor: '#F0B429',
  },
  modeText: {
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '700',
    fontSize: 12,
  },
  modeTextOn: {
    color: '#1a1404',
  },
  downloadPill: {
    position: 'absolute',
    left: 72,
    right: 72,
    alignItems: 'center',
    backgroundColor: 'rgba(10,12,10,0.82)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  downloadPillText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  attrib: {
    position: 'absolute',
    left: 16,
    right: 114,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
  },
});
