import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { backActionConsumesPress, resolveBackAction } from '../navigation/backAction';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding, resolvedBottomInset } from '../layout/safeArea';
import { packManager } from '../packs/PackManager';
import { resolveElevation } from '../geo/dem';
import { normalizeHeading } from '../geo/angles';
import { verticalFovFromHorizontal } from '../geo/projection';
import { nearbyList, projectNearbyPois } from '../ar/selectPois';
import { buildPoiDetail, poiDetailFromProjected } from '../ar/poiDetail';
import { layoutArOverlay } from '../ar/declutter';
import { useSmoothedMarkers } from '../ar/useSmoothedMarkers';
import { useLocation } from '../sensors/useLocation';
import { useOrientation } from '../sensors/useOrientation';
import {
  isCameraOverlayModalOpen,
  isCameraPreviewActive,
  isOrientationLive,
  pickLiveOrFrozen,
  shouldRunArWork,
} from '../sensors/cameraPause';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  loadAlignOffset,
  loadCarPin,
  loadSettings,
  saveAlignOffset,
  saveCarPin,
  saveSettings,
  CarPin,
} from '../storage/settings';
import { ParkPack, PoiCategory, PointOfInterest, ProjectedPoi } from '../types';
import { CameraPreview } from '../components/camera/CameraPreview';
import { CompassTape } from '../components/ar/CompassTape';
import { MarkerLeader, PoiBadge } from '../components/ar/PoiBadge';
import { EdgeIndicator } from '../components/ar/EdgeIndicator';
import { ClusterPill } from '../components/ar/ClusterPill';
import { ClusterSheet } from '../components/sheets/ClusterSheet';
import { TapToAlign } from '../components/ar/TapToAlign';
import { PoiDetailSheet } from '../components/sheets/PoiDetailSheet';
import { FilterSettingsSheet } from '../components/sheets/FilterSettingsSheet';
import { EyeIcon } from '../components/icons/EyeIcon';
import { OnboardingScreen } from '../components/onboarding/OnboardingScreen';
import { useOfflineMaps } from '../services/useOfflineMaps';
import {
  hasBothHikarPermissions,
  requestHikarPermissions,
} from '../sensors/permissions';
import { OfflineTopoMap } from '../components/map/OfflineTopoMap';
import { OfflineMapSheet } from '../components/sheets/OfflineMapSheet';
import { CalibrateCompassSheet } from '../components/sheets/CalibrateCompassSheet';
import { offlineMapFabState } from '../map/offlineMapUi';
import { SkyPathOverlay } from '../components/ar/SkyPathOverlay';
import { SkyTimeScrubber } from '../components/ar/SkyTimeScrubber';
import { isCompassAccuracyAlert } from '../sensors/compassAccuracy';
import { dateAtMinutes, minutesSinceMidnight } from '../geo/astro';
import { distanceToBoundingBoxMeters } from '../geo/boundsDistance';
import {
  isOutOfPackRange,
  outOfRangeTitle,
  shouldShowOutOfRangeCard,
} from '../ar/outOfRange';
import {
  applyVirtualPreviewFix,
  defaultPreviewSpot,
  excludePreviewSelfPois,
  previewSpotById,
} from '../ar/previewSpots';
import { OutOfRangeCard } from '../components/ar/OutOfRangeCard';
import { PreviewPill } from '../components/ar/PreviewPill';
import { SyntheticTerrainBackdrop } from '../components/ar/SyntheticTerrainBackdrop';
import { getDemSkyline } from '../ar/demSkyline';

const HORIZONTAL_FOV = 66;

export function HikARScreen() {
  const insets = useSafeAreaInsets();
  const [pack, setPack] = useState(() => packManager.loadDefault());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsReady, setSettingsReady] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [alignOffset, setAlignOffset] = useState(0);
  const [carPin, setCarPin] = useState<CarPin | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapMounted, setMapMounted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [alignOpen, setAlignOpen] = useState(false);
  const [calibrateOpen, setCalibrateOpen] = useState(false);
  const [offlineMapOpen, setOfflineMapOpen] = useState(false);
  const [previewSpotId, setPreviewSpotId] = useState<string | null>(null);
  const [previewDragDeg, setPreviewDragDeg] = useState(0);
  const [skyMinutes, setSkyMinutes] = useState(() => minutesSinceMidnight(new Date()));
  const [selected, setSelected] = useState<ProjectedPoi | null>(null);
  const [clusterItems, setClusterItems] = useState<ProjectedPoi[] | null>(null);
  const [mapFocus, setMapFocus] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mapSelectedPoi, setMapSelectedPoi] = useState<PointOfInterest | null>(null);
  const [size, setSize] = useState({ width: 390, height: 844 });

  useEffect(() => {
    loadSettings().then((loaded) => {
      setSettings(loaded);
      setSettingsReady(true);
    });
    loadAlignOffset().then(setAlignOffset);
    loadCarPin().then(setCarPin);
  }, []);

  const persistSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next).catch(() => undefined);
  }, []);

  const liveReady = settingsReady && settings.hasCompletedOnboarding && !introOpen;
  const offlinePacks = useMemo(
    () => packManager.list(settings.developerMode && settings.enableDevPacks),
    [settings.developerMode, settings.enableDevPacks],
  );
  const availablePackOptions = useMemo(
    () =>
      offlinePacks.map((item) => ({
        id: item.manifest.id,
        name: item.manifest.name,
        isDevPack: Boolean(item.manifest.isDevPack),
      })),
    [offlinePacks],
  );
  const offlineMaps = useOfflineMaps(offlinePacks);
  const { fix, loading } = useLocation({
    mockLocation: settings.developerMode && settings.mockLocation,
    enabled: liveReady,
  });

  useEffect(() => {
    const includeDevPacks = settings.developerMode && settings.enableDevPacks;
    const next = packManager.selectForLocation(fix, {
      includeDevPacks,
      manualPackId:
        settings.packSelection !== 'auto' ? settings.packSelection : null,
    });
    setPack(next);
  }, [fix, settings.developerMode, settings.enableDevPacks, settings.packSelection]);
  const cameraOverlayState = {
    hasCompletedOnboarding: settings.hasCompletedOnboarding,
    introOpen,
    settingsOpen,
    detailOpen: selected != null,
    clusterOpen: clusterItems != null && clusterItems.length > 0,
    alignOpen,
    calibrateOpen,
    mapOpen,
  };
  const cameraPaused = isCameraOverlayModalOpen(cameraOverlayState);
  const arWorkActive = shouldRunArWork(cameraOverlayState);
  const orientation = useOrientation({
    declinationDeg: pack.manifest.magneticDeclinationDeg,
    alignOffsetDeg: alignOffset,
    mockHeadingDeg:
      settings.developerMode && settings.mockLocation ? 196 : undefined,
    enabled: isOrientationLive(cameraOverlayState),
  });

  const enabledCategories = useMemo(
    () => new Set<PoiCategory>(settings.enabledCategories),
    [settings.enabledCategories],
  );

  const previewSpot = useMemo(
    () => (previewSpotId ? previewSpotById(pack, previewSpotId) : null),
    [pack, previewSpotId],
  );
  const previewActive = previewSpot != null;
  const viewHeadingDeg = previewActive
    ? normalizeHeading(orientation.headingDeg + previewDragDeg)
    : orientation.headingDeg;
  const previewSkyline = useMemo(
    () => (previewSpot ? getDemSkyline(pack.dem, previewSpot) : null),
    [pack.dem, previewSpot],
  );
  const arFix = useMemo(
    () => applyVirtualPreviewFix(fix, previewSpot),
    [fix, previewSpot],
  );
  const overlayPois = useMemo(
    () => excludePreviewSelfPois(pack.pois, previewSpot),
    [pack.pois, previewSpot],
  );
  const packDistanceMeters = fix
    ? distanceToBoundingBoxMeters(fix, pack.manifest.boundingBox)
    : 0;
  const outOfRange = isOutOfPackRange(fix, pack.manifest.boundingBox);
  const showOutOfRangeCard = shouldShowOutOfRangeCard({
    mapOpen,
    previewActive,
    cameraModalOpen: cameraPaused,
    hasFix: Boolean(fix),
    outOfRange,
  });

  const userElevation = useMemo(() => {
    if (!arFix) {
      return pack.dem.minElevation;
    }
    return resolveElevation(pack.dem, arFix, arFix.altitudeMeters);
  }, [arFix, pack.dem]);

  const camera = useMemo(
    () => ({
      width: size.width,
      height: size.height,
      horizontalFovDeg: HORIZONTAL_FOV,
      verticalFovDeg: verticalFovFromHorizontal(
        HORIZONTAL_FOV,
        size.width,
        size.height,
      ),
    }),
    [size],
  );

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
    });
  }, [
    arFix,
    userElevation,
    viewHeadingDeg,
    orientation.pitchDeg,
    camera,
    pack,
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

  const smoothed = useSmoothedMarkers(projected, !arWorkActive);

  const overlayLayout = useMemo(
    () =>
      arWorkActive
        ? layoutArOverlay(smoothed, {
            selectedId: selected?.poi.id ?? null,
            hideBehindRidge: settings.hideBehindRidge,
            screenWidth: size.width,
            screenHeight: size.height,
          })
        : { markers: [], edges: [] },
    [
      arWorkActive,
      smoothed,
      selected?.poi.id,
      settings.hideBehindRidge,
      size.width,
      size.height,
    ],
  );
  const laidOut = overlayLayout.markers;
  const edgeIndicators = overlayLayout.edges;

  const nearby = useMemo(() => {
    if (!arFix) {
      return [];
    }
    return nearbyList(
      overlayPois,
      arFix,
      settings.maxDistanceMeters,
      enabledCategories,
    );
  }, [arFix, overlayPois, settings.maxDistanceMeters, enabledCategories]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
  };

  const openPoi = useCallback((item: ProjectedPoi) => {
    setSelected(item);
    setClusterItems(null);
    setSettingsOpen(false);
  }, []);
  const openOfflineMap = useCallback(() => setOfflineMapOpen(true), []);
  const closeOfflineMap = useCallback(() => setOfflineMapOpen(false), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closeDetail = useCallback(() => {
    if (mapOpen) {
      setMapSelectedPoi(null);
      return;
    }
    setSelected(null);
  }, [mapOpen]);
  const clearMapSelection = useCallback(() => setMapSelectedPoi(null), []);
  const onSelectMapPoi = useCallback((poi: PointOfInterest) => {
    setMapSelectedPoi(poi);
    setMapFocus({ latitude: poi.latitude, longitude: poi.longitude });
  }, []);
  const onMapModeChange = useCallback(
    (mapMode: AppSettings['mapMode']) => persistSettings({ ...settings, mapMode }),
    [persistSettings, settings],
  );
  const onDropCar = useCallback(() => {
    if (!fix) {
      return;
    }
    const next = { latitude: fix.latitude, longitude: fix.longitude };
    setCarPin(next);
    saveCarPin(next).catch(() => undefined);
  }, [fix]);
  const onClearCar = useCallback(() => {
    setCarPin(null);
    saveCarPin(null).catch(() => undefined);
  }, []);
  const mapDetailItem = useMemo(
    () =>
      mapOpen && mapSelectedPoi
        ? buildPoiDetail(mapSelectedPoi, fix, userElevation, pack.dem)
        : null,
    [mapOpen, mapSelectedPoi, fix, userElevation, pack.dem],
  );
  const cameraDetailItem = useMemo(
    () => (selected ? poiDetailFromProjected(selected) : null),
    [selected],
  );

  const openPoiFromList = useCallback(
    (poi: PointOfInterest) => {
      const existing = projected.find((item) => item.poi.id === poi.id);
      if (existing) {
        openPoi(existing);
        return;
      }
      if (!arFix) {
        return;
      }
      const rebuilt = projectNearbyPois({
        user: arFix,
        userElevationM: userElevation,
        headingDeg: viewHeadingDeg,
        pitchDeg: orientation.pitchDeg,
        camera,
        pois: [poi],
        dem: pack.dem,
        maxDistanceMeters: settings.maxDistanceMeters,
        enabledCategories: new Set([poi.category]),
        // Nearby can list behind-ridge landmarks even while In sight is on.
        hideBehindRidge: false,
      })[0];
      if (rebuilt) {
        openPoi(rebuilt);
      }
    },
    [
      projected,
      openPoi,
      arFix,
      userElevation,
      viewHeadingDeg,
      orientation.pitchDeg,
      camera,
      pack.dem,
      settings.maxDistanceMeters,
    ],
  );
  const mapOpenRef = useRef(mapOpen);
  mapOpenRef.current = mapOpen;
  const openPoiFromListRef = useRef(openPoiFromList);
  openPoiFromListRef.current = openPoiFromList;
  const frozenMapHeadingRef = useRef(orientation.headingDeg);
  if (mapOpen) {
    frozenMapHeadingRef.current = orientation.headingDeg;
  }
  const onSelectNearbyPoi = useCallback((poi: PointOfInterest) => {
    setSettingsOpen(false);
    if (mapOpenRef.current) {
      setMapSelectedPoi(poi);
      setMapFocus({ latitude: poi.latitude, longitude: poi.longitude });
      return;
    }
    openPoiFromListRef.current(poi);
  }, []);
  const onDownloadTopo = useCallback((item: ParkPack) => {
    offlineMaps.download(item).catch(() => undefined);
  }, [offlineMaps.download]);
  const offlineMapsRef = useRef(offlineMaps);
  offlineMapsRef.current = offlineMaps;
  const onRemoveTopo = useCallback((packId: string) => {
    offlineMapsRef.current.remove(packId).catch(() => undefined);
  }, []);
  const onCancelTopo = useCallback((packId: string) => {
    offlineMapsRef.current.cancel(packId).catch(() => undefined);
  }, []);
  const packRef = useRef(pack);
  packRef.current = pack;
  const onDownloadActivePack = useCallback(() => {
    offlineMapsRef.current.download(packRef.current).catch(() => undefined);
  }, []);
  const onCancelActivePack = useCallback(() => {
    offlineMapsRef.current.cancel(packRef.current.manifest.id).catch(() => undefined);
  }, []);
  const onDeleteActivePack = useCallback(() => {
    offlineMapsRef.current.remove(packRef.current.manifest.id).catch(() => undefined);
  }, []);
  const onOpenAlign = useCallback(() => {
    setSettingsOpen(false);
    setAlignOpen(true);
  }, []);
  const onOpenIntro = useCallback(() => {
    setSettingsOpen(false);
    setIntroOpen(true);
  }, []);
  const closeCluster = useCallback(() => setClusterItems(null), []);
  const closeCalibrate = useCallback(() => setCalibrateOpen(false), []);
  const openAlignFromCalibrate = useCallback(() => {
    setCalibrateOpen(false);
    setAlignOpen(true);
  }, []);
  const onPrimaryDetailAction = useCallback(
    (item: { poi: PointOfInterest }) => {
      if (mapOpenRef.current) {
        setMapOpen(false);
        setMapSelectedPoi(null);
        openPoiFromListRef.current(item.poi);
        return;
      }
      setSelected(null);
      setMapSelectedPoi(item.poi);
      setMapFocus({
        latitude: item.poi.latitude,
        longitude: item.poi.longitude,
      });
      setMapMounted(true);
      setMapOpen(true);
    },
    [],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const action = resolveBackAction({
        hasCompletedOnboarding: settings.hasCompletedOnboarding,
        introOpen,
        settingsOpen,
        detailOpen: selected != null,
        clusterOpen: clusterItems != null,
        alignOpen,
        calibrateOpen,
        mapOpen,
        mapSelectionOpen: mapSelectedPoi != null,
        offlineMapOpen,
        previewOpen: previewActive,
      });
      if (action === 'close-intro') {
        if (settings.hasCompletedOnboarding) {
          setIntroOpen(false);
        }
        return true;
      }
      if (action === 'close-align') {
        setAlignOpen(false);
        return true;
      }
      if (action === 'close-calibrate') {
        setCalibrateOpen(false);
        return true;
      }
      if (action === 'close-settings') {
        setSettingsOpen(false);
        return true;
      }
      if (action === 'close-detail') {
        setSelected(null);
        return true;
      }
      if (action === 'close-cluster') {
        setClusterItems(null);
        return true;
      }
      if (action === 'close-preview') {
        setPreviewSpotId(null);
        setPreviewDragDeg(0);
        return true;
      }
      if (action === 'close-offline-map') {
        setOfflineMapOpen(false);
        return true;
      }
      if (action === 'clear-map-selection') {
        setMapSelectedPoi(null);
        return true;
      }
      if (action === 'close-map') {
        setMapOpen(false);
        setMapSelectedPoi(null);
        setOfflineMapOpen(false);
        return true;
      }
      return !backActionConsumesPress(action);
    });
    return () => sub.remove();
  }, [
    settings.hasCompletedOnboarding,
    introOpen,
    settingsOpen,
    selected,
    clusterItems,
    alignOpen,
    calibrateOpen,
    mapOpen,
    mapSelectedPoi,
    offlineMapOpen,
    previewActive,
  ]);

  const finishIntro = async () => {
    const revisit = settings.hasCompletedOnboarding;
    const alreadyGranted = revisit ? await hasBothHikarPermissions() : false;
    if (!alreadyGranted) {
      await requestHikarPermissions();
    }
    if (!settings.hasCompletedOnboarding) {
      persistSettings({ ...settings, hasCompletedOnboarding: true });
    }
    setIntroOpen(false);
  };

  if (!settingsReady) {
    return <View style={styles.root} />;
  }

  if (!settings.hasCompletedOnboarding || introOpen) {
    return (
      <View style={styles.root}>
        <OnboardingScreen
          fromSettings={settings.hasCompletedOnboarding}
          onContinue={() => {
            finishIntro().catch(() => undefined);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.root} onLayout={onLayout}>
      {!mapOpen && previewActive && previewSkyline && (
        <SyntheticTerrainBackdrop
          skyline={previewSkyline}
          headingDeg={viewHeadingDeg}
          pitchDeg={orientation.pitchDeg}
          camera={camera}
          dragHeadingDeg={previewDragDeg}
          onDragHeadingChange={setPreviewDragDeg}
        />
      )}
      {!previewActive && (
        <CameraPreview
          active={!mapOpen && isCameraPreviewActive(cameraOverlayState)}
        />
      )}

      {!mapOpen && (
        <View style={styles.overlay} pointerEvents="box-none">
          <View style={[styles.topChrome, { paddingTop: insets.top + 8 }]}>
            <CompassTape
              headingDeg={viewHeadingDeg}
              accuracyAlert={isCompassAccuracyAlert(orientation.accuracy)}
              onPressAlert={() => setCalibrateOpen(true)}
            />
            {previewActive && previewSpot && !cameraPaused && (
              <PreviewPill
                spot={previewSpot}
                onExit={() => {
                  setPreviewSpotId(null);
                  setPreviewDragDeg(0);
                }}
              />
            )}
          </View>

          {settings.developerMode && settings.showSunMoonPath && arFix && arWorkActive && !showOutOfRangeCard && (
            <SkyPathOverlay
              latitude={arFix.latitude}
              longitude={arFix.longitude}
              at={dateAtMinutes(new Date(), skyMinutes)}
              headingDeg={viewHeadingDeg}
              pitchDeg={orientation.pitchDeg}
              camera={camera}
            />
          )}

          {!showOutOfRangeCard && laidOut.map((layout) => (
            <MarkerLeader key={`leader-${layout.id}`} layout={layout} />
          ))}

          {!showOutOfRangeCard && laidOut.map((layout) =>
            layout.kind === 'cluster' ? (
              <ClusterPill
                key={layout.id}
                layout={layout}
                dimmed={selected != null}
                onPress={(cluster) => setClusterItems(cluster.clusterItems ?? [])}
              />
            ) : layout.item ? (
              <PoiBadge
                key={layout.id}
                layout={layout}
                units={settings.units}
                selected={selected?.poi.id === layout.item.poi.id}
                dimmed={Boolean(selected && selected.poi.id !== layout.item.poi.id)}
                onPress={openPoi}
              />
            ) : null,
          )}

          {!showOutOfRangeCard && arWorkActive && edgeIndicators.map((indicator) => (
            <EdgeIndicator
              key={indicator.item.poi.id}
              indicator={indicator}
              units={settings.units}
              dimmed={selected != null}
              onPress={openPoi}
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
                hdg {orientation.headingDeg.toFixed(1)}° mag {orientation.magneticHeadingDeg.toFixed(1)}°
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
              title={outOfRangeTitle(packDistanceMeters, pack.manifest.name, settings.units)}
              mapsCached={offlineMaps.records[pack.manifest.id]?.phase === 'ready'}
              onPreview={() => {
                const spot = defaultPreviewSpot(pack);
                if (spot) {
                  setPreviewDragDeg(0);
                  setPreviewSpotId(spot.id);
                }
              }}
              onExploreMap={() => {
                setMapFocus(pack.manifest.center);
                setMapMounted(true);
                setMapOpen(true);
              }}
              onDownloadMaps={() => {
                setMapFocus(pack.manifest.center);
                setMapMounted(true);
                setMapOpen(true);
                setOfflineMapOpen(true);
              }}
            />
          )}
        </View>
      )}

      {(mapOpen || mapMounted) && (
        <View
          style={mapOpen ? styles.mapLayer : styles.mapLayerHidden}
          pointerEvents={mapOpen ? 'auto' : 'none'}
        >
        <OfflineTopoMap
          pack={pack}
          user={fix}
          headingDeg={mapOpen ? orientation.headingDeg : frozenMapHeadingRef.current}
          pois={pack.pois}
          enabledCategories={enabledCategories}
          carPin={carPin}
          mapMode={settings.mapMode}
          focus={mapFocus}
          selectedPoi={mapSelectedPoi}
          showPackBounds={
            (settings.developerMode && settings.showPackBounds) || offlineMapOpen
          }
          offlineFabState={offlineMapFabState(offlineMaps.records[pack.manifest.id])}
          onOpenOfflineMap={openOfflineMap}
          onMapModeChange={onMapModeChange}
          onSelectPoi={onSelectMapPoi}
          onClearSelection={clearMapSelection}
          onDropCar={onDropCar}
          onClearCar={onClearCar}
        />
        </View>
      )}

      {        arWorkActive &&
        !alignOpen &&
        !calibrateOpen &&
        settings.developerMode &&
        settings.showSunMoonPath &&
        arFix &&
        !mapOpen &&
        !showOutOfRangeCard && (
        <View
          pointerEvents="box-none"
          style={[
            styles.skyScrubber,
            { bottom: bottomOverlayPadding(insets.bottom, 68) },
          ]}
        >
          <SkyTimeScrubber
            latitude={arFix.latitude}
            longitude={arFix.longitude}
            day={new Date()}
            minutes={skyMinutes}
            onChangeMinutes={setSkyMinutes}
          />
        </View>
      )}

      {!alignOpen && !calibrateOpen && (
        <View
          pointerEvents="box-none"
          style={[
            styles.bottomChrome,
            { paddingBottom: bottomOverlayPadding(insets.bottom, 16) },
          ]}
        >
          <Pressable
            style={[styles.chromeButton, styles.dockButton]}
            onPress={() => setSettingsOpen(true)}
          >
            <Text style={styles.chromeText}>Filters</Text>
          </Pressable>
          {mapOpen ? (
            <View style={styles.dockSpacer} />
          ) : (
            <Pressable
              style={[
                styles.chromeButton,
                styles.visibilityButton,
                settings.hideBehindRidge && styles.chromeButtonOn,
              ]}
              onPress={() =>
                persistSettings({
                  ...settings,
                  hideBehindRidge: !settings.hideBehindRidge,
                })
              }
            >
              <EyeIcon
                size={14}
                color={settings.hideBehindRidge ? '#1a1404' : '#fff'}
              />
              <Text
                style={[
                  styles.chromeText,
                  settings.hideBehindRidge && styles.chromeTextOn,
                ]}
              >
                {settings.hideBehindRidge ? 'In sight' : 'All nearby'}
              </Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.chromeButton, styles.dockButton]}
            onPress={() => {
              if (mapOpen) {
                setMapOpen(false);
                setMapSelectedPoi(null);
                setOfflineMapOpen(false);
                return;
              }
              setMapFocus(null);
              setMapMounted(true);
              setMapOpen(true);
            }}
          >
            <Text style={styles.chromeText}>{mapOpen ? 'Camera' : 'Map'}</Text>
          </Pressable>
        </View>
      )}

      <ClusterSheet
        items={clusterItems}
        units={settings.units}
        onClose={closeCluster}
        onSelect={openPoi}
      />

      <PoiDetailSheet
        item={mapOpen ? mapDetailItem : cameraDetailItem}
        units={settings.units}
        primaryActionLabel={mapOpen ? 'View in AR' : 'Show on Map'}
        onClose={closeDetail}
        onPrimaryAction={onPrimaryDetailAction}
      />

      <FilterSettingsSheet
        visible={settingsOpen}
        settings={settings}
        nearby={nearby}
        pois={pack.pois}
        dem={pack.dem}
        user={arFix}
        liveUser={fix}
        userElevationM={userElevation}
        packName={pack.manifest.name}
        packVersion={pack.manifest.version}
        activePackId={pack.manifest.id}
        availablePacks={availablePackOptions}
        offlinePacks={offlinePacks}
        offlineRecords={offlineMaps.records}
        onDownloadTopo={onDownloadTopo}
        onRemoveTopo={onRemoveTopo}
        onCancelTopo={onCancelTopo}
        onChange={persistSettings}
        onClose={closeSettings}
        onSelectPoi={onSelectNearbyPoi}
        onOpenAlign={onOpenAlign}
        onOpenIntro={onOpenIntro}
      />

      <OfflineMapSheet
        visible={offlineMapOpen && mapOpen}
        pack={pack}
        record={offlineMaps.records[pack.manifest.id]}
        onClose={closeOfflineMap}
        onDownload={onDownloadActivePack}
        onCancel={onCancelActivePack}
        onDelete={onDeleteActivePack}
      />

      <CalibrateCompassSheet
        visible={calibrateOpen}
        accuracy={orientation.accuracy}
        onClose={closeCalibrate}
        onOpenAlign={openAlignFromCalibrate}
      />

      {alignOpen && arFix && (
        <TapToAlign
          user={arFix}
          headingDeg={viewHeadingDeg}
          pois={pack.pois}
          onClose={() => setAlignOpen(false)}
          onAlign={(offset) => {
            const next = alignOffset + offset;
            setAlignOffset(next);
            saveAlignOffset(next).catch(() => undefined);
            setAlignOpen(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  mapLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  mapLayerHidden: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
  },
  topChrome: {
    alignItems: 'center',
  },
  bottomChrome: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  chromeButton: {
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dockButton: {
    minWidth: 88,
    alignItems: 'center',
  },
  dockSpacer: {
    flex: 1,
  },
  skyScrubber: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 2,
    elevation: 2,
  },
  chromeButtonOn: {
    backgroundColor: '#F0B429',
    borderColor: '#F0B429',
  },
  chromeText: {
    color: '#fff',
    fontWeight: '700',
  },
  chromeTextOn: {
    color: '#1a1404',
  },
  visibilityButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
