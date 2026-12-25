import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  clearedMapCameraPadding,
  selectedPoiCameraPadding,
} from '../../map/mapSelectionCamera';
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
import { destinationPoint } from '../../geo/haversine';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CarPin } from '../../storage/settings';
import {
  buildMapStyle,
  MAP_MODES,
  mapAttribution,
  MapMode,
  showsOfflineTerrain,
} from '../../map/styles';
import { paddedOfflineBounds } from '../../map/offlineBounds';
import { buildPackBoundsGeoJson } from '../../map/packBoundsGeoJson';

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
  onMapModeChange: (mode: MapMode) => void;
  onSelectPoi: (poi: PointOfInterest) => void;
  onClearSelection?: () => void;
  onDropCar: () => void;
  onClearCar: () => void;
  offlineTopoReady?: boolean;
  offlineDownloadLabel?: string | null;
  onDownloadOfflineTopo?: () => void;
  showPackBounds?: boolean;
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
  onMapModeChange,
  onSelectPoi,
  onClearSelection,
  onDropCar,
  onClearCar,
  offlineTopoReady = false,
  offlineDownloadLabel = null,
  onDownloadOfflineTopo,
  showPackBounds = false,
}: OfflineTopoMapProps) {
  const insets = useSafeAreaInsets();
  const { height: viewportHeight } = useWindowDimensions();
  const hud = mapHudLayout(insets);
  const selectionPadding = useMemo(
    () => selectedPoiCameraPadding(viewportHeight, insets.top, insets.bottom),
    [viewportHeight, insets.top, insets.bottom],
  );
  const cameraRef = useRef<CameraRef>(null);
  const hadSelectionRef = useRef(false);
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
  const packBoundsGeoJson = useMemo(
    () => buildPackBoundsGeoJson(pack.manifest.boundingBox),
    [pack.manifest.boundingBox],
  );
  const offlineBufferGeoJson = useMemo(
    () => buildPackBoundsGeoJson(paddedOfflineBounds(pack)),
    [pack],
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

  useEffect(() => {
    if (!selectedPoi) {
      if (!hadSelectionRef.current) {
        return;
      }
      hadSelectionRef.current = false;
      cameraRef.current?.easeTo({
        center: mapCenterRef.current,
        padding: clearedMapCameraPadding(),
        duration: 280,
      });
      return;
    }
    hadSelectionRef.current = true;
    cameraRef.current?.easeTo({
      center: [selectedPoi.longitude, selectedPoi.latitude],
      padding: selectionPadding,
      duration: 450,
    });
  }, [selectedPoi, selectionPadding]);

  useEffect(() => {
    if (!carPin) {
      setFocusedOnCar(false);
    }
  }, [carPin]);

  const moveCamera = (
    center: [number, number],
    extra?: { bearing?: number; padding?: ReturnType<typeof clearedMapCameraPadding> },
  ) => {
    cameraRef.current?.easeTo({
      center,
      duration: 380,
      padding: extra?.padding ?? (selectedPoi ? selectionPadding : clearedMapCameraPadding()),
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
      moveCamera([carPin.longitude, carPin.latitude], {
        padding: clearedMapCameraPadding(),
      });
      setFocusedOnCar(true);
      return;
    }
    onClearCar();
    setFocusedOnCar(false);
  };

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
        {showPackBounds && (
          <>
            <GeoJSONSource id="offline-topo-buffer" data={offlineBufferGeoJson}>
              <Layer
                id="offline-topo-buffer-line"
                type="line"
                paint={{
                  'line-color': 'rgba(56, 189, 248, 0.7)',
                  'line-width': 1.5,
                  'line-dasharray': [2, 4],
                }}
              />
            </GeoJSONSource>
            <GeoJSONSource id="pack-bounds" data={packBoundsGeoJson}>
              <Layer
                id="pack-bounds-line"
                type="line"
                paint={{
                  'line-color': '#F0B429',
                  'line-width': 2,
                  'line-dasharray': [4, 3],
                }}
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
        {visiblePois.map((poi) => {
          const selected = selectedPoi?.id === poi.id;
          return (
            <Marker
              key={poi.id}
              id={poi.id}
              lngLat={[poi.longitude, poi.latitude]}
              anchor="center"
              onPress={() => {
                ignoreMapPressUntil.current = Date.now() + 350;
                onSelectPoi(poi);
              }}
            >
              <View style={styles.markerWrap}>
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
            moveCamera([user.longitude, user.latitude], {
              padding: clearedMapCameraPadding(),
            });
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

      <Text style={[styles.attrib, { bottom: hud.attributionBottom }]}>
        {mapAttribution(renderCachedTopo ? 'usgs-topo' : mapMode, pack.map.attribution)}
      </Text>
    </View>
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
  markerWrap: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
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
    width: 38,
    height: 38,
    borderRadius: 19,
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
    left: 114,
    right: 114,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
  },
});
