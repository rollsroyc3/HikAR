import React, { memo, MutableRefObject, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolvedBottomInset } from '../layout/safeArea';
import { normalizeHeading } from '../geo/angles';
import { projectNearbyPois } from '../ar/selectPois';
import { layoutArOverlay } from '../ar/declutter';
import { stabilizeLabelSlots, StickySlot } from '../ar/labelStickiness';
import { useEasedOverlay } from '../ar/useEasedOverlay';
import { useSmoothedMarkers } from '../ar/useSmoothedMarkers';
import { EdgeSide } from '../geo/projection';
import { LaidOutEdgeIndicator } from '../ar/edgeIndicators';
import { pickLiveOrFrozen } from '../sensors/cameraPause';
import { useOrientation } from '../sensors/useOrientation';
import { isCompassAccuracyAlert } from '../sensors/compassAccuracy';
import { dateAtMinutes } from '../geo/astro';
import { CameraIntrinsics } from '../geo/projection';
import {
  AppSettings,
} from '../storage/settings';
import {
  LatLon,
  ParkPack,
  PoiCategory,
  PointOfInterest,
  ProjectedPoi,
  UserFix,
} from '../types';
import { CompassTape } from '../components/ar/CompassTape';
import { MarkerLeader, PoiBadge } from '../components/ar/PoiBadge';
import { EdgeIndicator } from '../components/ar/EdgeIndicator';
import { ClusterPill } from '../components/ar/ClusterPill';
import { SkyPathOverlay } from '../components/ar/SkyPathOverlay';
import { SyntheticTerrainBackdrop } from '../components/ar/SyntheticTerrainBackdrop';
import { PreviewPill } from '../components/ar/PreviewPill';
import { PreviewSpot } from '../ar/previewSpots';
import { DemSkyline } from '../ar/demSkyline';
import { OutOfRangeCard } from '../components/ar/OutOfRangeCard';
import { publishOverlayLayout } from '../diagnostics/overlayProbe';
import { logFieldEvent } from '../diagnostics/fieldLog';

interface CameraLiveLayerProps {
  pack: ParkPack;
  settings: AppSettings;
  arFix: (LatLon & { altitudeMeters?: number }) | null;
  userElevation: number;
  camera: CameraIntrinsics;
  overlayPois: PointOfInterest[];
  enabledCategories: Set<PoiCategory>;
  previewActive: boolean;
  previewSpot: PreviewSpot | null;
  previewSkyline: DemSkyline | null;
  previewDragDeg: number;
  onPreviewDragChange: (headingDeg: number) => void;
  onExitPreview: () => void;
  cameraPaused: boolean;
  arWorkActive: boolean;
  showOutOfRangeCard: boolean;
  selected: ProjectedPoi | null;
  onSelectPoi: (item: ProjectedPoi) => void;
  onSelectCluster: (items: ProjectedPoi[]) => void;
  onCalibrate: () => void;
  skyMinutes: number;
  fix: UserFix | null;
  loading: boolean;
  projectedRef: MutableRefObject<ProjectedPoi[]>;
  outOfRangeTitle: string;
  mapsCached: boolean;
  onPreview: () => void;
  onExploreMap: () => void;
  onDownloadMaps: () => void;
}

function CameraLiveLayerInner({
  pack,
  settings,
  arFix,
  userElevation,
  camera,
  overlayPois,
  enabledCategories,
  previewActive,
  previewSpot,
  previewSkyline,
  previewDragDeg,
  onPreviewDragChange,
  onExitPreview,
  cameraPaused,
  arWorkActive,
  showOutOfRangeCard,
  selected,
  onSelectPoi,
  onSelectCluster,
  onCalibrate,
  skyMinutes,
  fix,
  loading,
  projectedRef,
  outOfRangeTitle,
  mapsCached,
  onPreview,
  onExploreMap,
  onDownloadMaps,
}: CameraLiveLayerProps) {
  const insets = useSafeAreaInsets();
  const orientation = useOrientation();
  const viewHeadingDeg = previewActive
    ? normalizeHeading(orientation.headingDeg + previewDragDeg)
    : orientation.headingDeg;

  const previousEdgeSides = useRef(new Map<string, EdgeSide>());
  const previousEdges = useRef<LaidOutEdgeIndicator[]>([]);
  const previousSlots = useRef(new Map<string, StickySlot>());

  const liveProjected = useMemo(() => {
    if (!arFix || !arWorkActive) {
      return [];
    }
    return projectNearbyPois({
      user: arFix,
      userElevationM: userElevation,
      headingDeg: viewHeadingDeg,
      pitchDeg: orientation.pitchDeg,
      camera,
      pois: overlayPois,
      dem: pack.dem,
      maxDistanceMeters: settings.maxDistanceMeters,
      enabledCategories,
      hideBehindRidge: settings.hideBehindRidge,
      previousEdgeSides: previousEdgeSides.current,
    });
  }, [
    arFix,
    userElevation,
    viewHeadingDeg,
    orientation.pitchDeg,
    camera,
    pack.dem,
    overlayPois,
    settings.maxDistanceMeters,
    enabledCategories,
    settings.hideBehindRidge,
    arWorkActive,
  ]);
  const frozenProjected = useRef(liveProjected);
  if (arWorkActive) {
    frozenProjected.current = liveProjected;
  }
  const projected = pickLiveOrFrozen(
    cameraPaused,
    liveProjected,
    frozenProjected.current,
  );
  projectedRef.current = projected;

  const smoothed = useSmoothedMarkers(projected, !arWorkActive);
  const laidOut = useMemo(
    () =>
      arWorkActive
        ? layoutArOverlay(smoothed, {
            selectedId: selected?.poi.id ?? null,
            hideBehindRidge: settings.hideBehindRidge,
            screenWidth: camera.width,
            screenHeight: camera.height,
            previousEdges: previousEdges.current,
          })
        : { markers: [], edges: [] },
    [
      arWorkActive,
      smoothed,
      selected?.poi.id,
      settings.hideBehindRidge,
      camera.width,
      camera.height,
    ],
  );
  const sticky = stabilizeLabelSlots(
    laidOut.markers,
    laidOut.edges,
    previousSlots.current,
    Date.now(),
    camera.height,
  );
  if (arWorkActive) {
    previousSlots.current = sticky.slots;
    previousEdges.current = laidOut.edges;
    const nextSides = new Map<string, EdgeSide>();
    for (const item of projected) {
      if (item.edgeSide) {
        nextSides.set(item.poi.id, item.edgeSide);
      }
    }
    previousEdgeSides.current = nextSides;
  }
  const easedLayout = useEasedOverlay(sticky.markers, laidOut.edges);
  if (arWorkActive) {
    publishOverlayLayout(sticky.markers, laidOut.edges, logFieldEvent);
  }

  return (
    <>
      {previewActive && previewSkyline && (
        <SyntheticTerrainBackdrop
          skyline={previewSkyline}
          headingDeg={viewHeadingDeg}
          pitchDeg={orientation.pitchDeg}
          camera={camera}
          dragHeadingDeg={previewDragDeg}
          onDragHeadingChange={onPreviewDragChange}
        />
      )}
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={[styles.topChrome, { paddingTop: insets.top + 8 }]}>
          <CompassTape
            headingDeg={viewHeadingDeg}
            accuracyAlert={isCompassAccuracyAlert(orientation.accuracy)}
            onPressAlert={onCalibrate}
          />
          {previewActive && previewSpot && !cameraPaused && (
            <PreviewPill spot={previewSpot} onExit={onExitPreview} />
          )}
        </View>

        {settings.developerMode &&
          settings.showSunMoonPath &&
          arFix &&
          arWorkActive &&
          !showOutOfRangeCard && (
            <SkyPathOverlay
              latitude={arFix.latitude}
              longitude={arFix.longitude}
              at={dateAtMinutes(new Date(), skyMinutes)}
              headingDeg={viewHeadingDeg}
              pitchDeg={orientation.pitchDeg}
              camera={camera}
            />
          )}

        {!showOutOfRangeCard &&
          easedLayout.markers.map((layout) => (
            <MarkerLeader key={`leader-${layout.id}`} layout={layout} />
          ))}

        {!showOutOfRangeCard &&
          easedLayout.markers.map((layout) =>
            layout.kind === 'cluster' ? (
              <ClusterPill
                key={layout.id}
                layout={layout}
                dimmed={selected != null}
                onPress={(cluster) => onSelectCluster(cluster.clusterItems ?? [])}
              />
            ) : layout.item ? (
              <PoiBadge
                key={layout.id}
                layout={layout}
                units={settings.units}
                selected={selected?.poi.id === layout.item.poi.id}
                dimmed={Boolean(selected && selected.poi.id !== layout.item.poi.id)}
                onPress={onSelectPoi}
              />
            ) : null,
          )}

        {!showOutOfRangeCard &&
          arWorkActive &&
          easedLayout.edges.map((indicator) => (
            <EdgeIndicator
              key={indicator.item.poi.id}
              indicator={indicator}
              units={settings.units}
              dimmed={selected != null}
              onPress={onSelectPoi}
            />
          ))}

        {settings.showDebug && (
          <View
            style={[
              styles.debug,
              { bottom: resolvedBottomInset(insets.bottom) + 72 },
            ]}
          >
            <Text style={styles.debugText}>
              hdg {orientation.headingDeg.toFixed(1)}° mag{' '}
              {orientation.magneticHeadingDeg.toFixed(1)}°
            </Text>
            <Text style={styles.debugText}>
              pitch {orientation.pitchDeg.toFixed(1)}° elev {userElevation.toFixed(0)} m
            </Text>
            <Text style={styles.debugText}>
              {fix ? `${fix.latitude.toFixed(5)}, ${fix.longitude.toFixed(5)}` : 'no fix'}
            </Text>
          </View>
        )}

        {loading && !fix && (
          <View style={styles.loading}>
            <Text style={styles.loadingText}>Finding GPS…</Text>
          </View>
        )}

        {showOutOfRangeCard && (
          <OutOfRangeCard
            title={outOfRangeTitle}
            mapsCached={mapsCached}
            onPreview={onPreview}
            onExploreMap={onExploreMap}
            onDownloadMaps={onDownloadMaps}
          />
        )}
      </View>
    </>
  );
}

export const CameraLiveLayer = memo(CameraLiveLayerInner);

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topChrome: {
    alignItems: 'center',
  },
  debug: {
    position: 'absolute',
    left: 12,
    bottom: 78,
    backgroundColor: 'rgba(0,0,0,0.55)',
    padding: 8,
    borderRadius: 8,
  },
  debugText: {
    color: '#86EFAC',
    fontFamily: 'monospace',
    fontSize: 11,
  },
  loading: {
    position: 'absolute',
    top: '48%',
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loadingText: {
    color: '#fff',
    fontWeight: '600',
  },
});
