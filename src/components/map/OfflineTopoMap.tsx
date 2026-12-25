import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding, resolvedBottomInset } from '../../layout/safeArea';
import {
  Camera,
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

interface OfflineTopoMapProps {
  pack: ParkPack;
  user: LatLon | null;
  headingDeg: number;
  pois: PointOfInterest[];
  enabledCategories: Set<PoiCategory>;
  carPin: CarPin | null;
  mapMode: MapMode;
  focus?: LatLon | null;
  onMapModeChange: (mode: MapMode) => void;
  onSelectPoi: (poi: PointOfInterest) => void;
  onDropCar: () => void;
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
  onMapModeChange,
  onSelectPoi,
  onDropCar,
  onClose,
  offlineTopoReady = false,
  offlineDownloadLabel = null,
  onDownloadOfflineTopo,
}: OfflineTopoMapProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = resolvedBottomInset(insets.bottom);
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

  return (
    <View style={styles.container}>
      <Map style={styles.map} mapStyle={mapStyle}>
        <Camera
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
        {pois
          .filter((poi) => enabledCategories.has(poi.category))
          .map((poi) => (
            <Marker
              key={poi.id}
              id={poi.id}
              lngLat={[poi.longitude, poi.latitude]}
              onPress={() => onSelectPoi(poi)}
            >
              <View style={styles.pin}>
                <CategoryIcon category={poi.category} size={14} />
              </View>
            </Marker>
          ))}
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

      <View style={[styles.topBar, { top: Math.max(insets.top, 24) + 8 }]}>
        <Pressable style={styles.back} onPress={onClose}>
          <Text style={styles.backText}>AR Camera</Text>
        </Pressable>
        <Pressable style={styles.carButton} onPress={onDropCar}>
          <Text style={styles.carButtonText}>{carPin ? 'Clear Car' : 'Drop Car'}</Text>
        </Pressable>
      </View>

      {offlineDownloadLabel && onDownloadOfflineTopo && (
        <Pressable
          style={[styles.downloadPill, { bottom: bottomInset + 84 }]}
          onPress={onDownloadOfflineTopo}
        >
          <Text style={styles.downloadPillText}>{offlineDownloadLabel}</Text>
        </Pressable>
      )}

      <View style={[styles.modeBar, { bottom: bottomInset + 36 }]}>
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
      <Text style={[styles.attrib, { bottom: bottomOverlayPadding(insets.bottom, 8) }]}>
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
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  back: {
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backText: {
    color: '#fff',
    fontWeight: '700',
  },
  carButton: {
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  carButtonText: {
    color: '#fff',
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
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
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
    alignSelf: 'center',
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
    alignSelf: 'center',
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
  },
});
