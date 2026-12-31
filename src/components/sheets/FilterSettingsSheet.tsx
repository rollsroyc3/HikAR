import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Dimensions,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import { SHEET_BACKDROP_OPACITY } from '../../gestures/sheetMotion';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import {
  filterDrawerHeight,
  filterDrawerKeyboardLift,
} from '../../layout/filterDrawer';
import {
  ALL_CATEGORIES,
  CATEGORY_LABELS,
  ElevationGrid,
  LatLon,
  ParkPack,
  PoiCategory,
  PointOfInterest,
} from '../../types';
import { formatDistance } from '../../geo/units';
import { resolveElevation, usesRidgeElevation } from '../../geo/dem';
import { checkLineOfSight } from '../../geo/los';
import { CategoryIcon } from '../icons/CategoryIcon';
import { ElevationDeltaBadge } from '../icons/ElevationDeltaBadge';
import { AppSettings } from '../../storage/settings';
import {
  countLandmarks,
  formatLandmarkRangeSummary,
} from '../../ar/landmarkCounts';
import { defaultEnabledCategories } from '../../ar/selectPois';
import {
  buildNearbyListModel,
  nearbyTabCount,
} from '../../ar/nearbySearch';
import { estimateOfflineTopo, formatCacheSize } from '../../map/offlineBounds';
import { OfflineCacheRecord } from '../../services/offlineMaps';
import {
  buildFeedbackFormUrl,
  formatFeedbackAppInfo,
  formatFeedbackCoords,
} from '../../utils/feedback';
import { markTabSwitch } from '../../perf/tabSwitchTiming';
import { FieldLogSettings } from '../../diagnostics/FieldLogSettings';

interface NearbyItem extends PointOfInterest {
  distanceMeters: number;
}

interface PackOption {
  id: string;
  name: string;
  isDevPack: boolean;
}

interface FilterSettingsSheetProps {
  visible: boolean;
  settings: AppSettings;
  nearby: NearbyItem[];
  pois: PointOfInterest[];
  dem: ElevationGrid;
  user: LatLon | null;
  liveUser?: LatLon | null;
  userElevationM: number;
  packName: string;
  packVersion: string;
  activePackId: string;
  availablePacks: PackOption[];
  offlinePacks: ParkPack[];
  offlineRecords: Record<string, OfflineCacheRecord>;
  onDownloadTopo: (pack: ParkPack) => void;
  onRemoveTopo: (packId: string) => void;
  onCancelTopo: (packId: string) => void;
  onChange: (settings: AppSettings) => void;
  onClose: () => void;
  onSelectPoi: (poi: PointOfInterest) => void;
  onOpenAlign: () => void;
  onOpenIntro: () => void;
}

type DrawerTab = 'filters' | 'nearby' | 'settings';

const DISTANCE_PRESETS = [1609, 4828, 12875, 24140];

function FilterSettingsSheetInner({
  visible,
  settings,
  nearby,
  pois,
  dem,
  user,
  liveUser = null,
  userElevationM,
  packName,
  packVersion,
  activePackId,
  availablePacks,
  offlinePacks,
  offlineRecords,
  onDownloadTopo,
  onRemoveTopo,
  onCancelTopo,
  onChange,
  onClose,
  onSelectPoi,
  onOpenAlign,
  onOpenIntro,
}: FilterSettingsSheetProps) {
  const insets = useSafeAreaInsets();
  const sheet = useAnimatedBottomSheet({
    visible,
    onClose,
  });
  const [tab, setTab] = useState<DrawerTab>('filters');
  const [contentTab, setContentTab] = useState<DrawerTab>('filters');
  const [query, setQuery] = useState('');
  const [windowSize, setWindowSize] = useState(() => Dimensions.get('window'));
  const [screenHeight, setScreenHeight] = useState(
    () => Dimensions.get('screen').height,
  );
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (visible) {
      setTab('filters');
      setContentTab('filters');
      setQuery('');
    }
  }, [visible]);

  useEffect(() => {
    const dimensionSub = Dimensions.addEventListener('change', ({ window, screen }) => {
      setWindowSize(window);
      setScreenHeight(screen.height);
    });
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      dimensionSub.remove();
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const enabled = useMemo(
    () => new Set(settings.enabledCategories),
    [settings.enabledCategories],
  );
  const sheetActive = visible || sheet.mounted;
  const counts = useMemo(
    () =>
      sheetActive
        ? countLandmarks({
            pois,
            user,
            userElevationM,
            dem,
            maxDistanceMeters: settings.maxDistanceMeters,
            enabledCategories: enabled,
            hideBehindRidge: settings.hideBehindRidge,
          })
        : countLandmarks({
            pois: [],
            user,
            userElevationM,
            dem,
            maxDistanceMeters: settings.maxDistanceMeters,
            enabledCategories: enabled,
            hideBehindRidge: settings.hideBehindRidge,
          }),
    [
      sheetActive,
      pois,
      user,
      userElevationM,
      dem,
      settings.maxDistanceMeters,
      enabled,
      settings.hideBehindRidge,
    ],
  );

  const nearbyRows = useMemo(() => {
    if (!sheetActive) {
      return [];
    }
    return nearby.map((poi) => {
      const elevationMeters = resolveElevation(
        dem,
        poi,
        poi.elevationMeters,
        usesRidgeElevation(poi.category),
      );
      const behindRidge =
        user != null &&
        !checkLineOfSight(dem, user, userElevationM, poi, elevationMeters).visible;
      return {
        ...poi,
        elevationDeltaMeters: elevationMeters - userElevationM,
        behindRidge,
      };
    });
  }, [sheetActive, nearby, dem, user, userElevationM]);

  const nearbyModel = useMemo(
    () => buildNearbyListModel(nearbyRows, query, settings.hideBehindRidge),
    [nearbyRows, query, settings.hideBehindRidge],
  );
  const drawerHeight = filterDrawerHeight({
    windowHeight: windowSize.height,
    screenHeight,
    keyboardHeight,
    topInset: insets.top,
  });
  const keyboardLift = filterDrawerKeyboardLift({
    windowHeight: windowSize.height,
    screenHeight,
    keyboardHeight,
  });
  const sheetBottomPad =
    keyboardLift > 0 ? 12 : bottomOverlayPadding(insets.bottom, 16);

  const selectTab = useCallback((id: DrawerTab) => {
    markTabSwitch(`drawer tab ${id}`);
    setTab(id);
    requestAnimationFrame(() => {
      setContentTab(id);
    });
  }, []);

  if (!sheet.mounted) {
    return null;
  }

  const toggleCategory = (category: PoiCategory) => {
    const next = new Set(enabled);
    if (next.has(category)) {
      next.delete(category);
    } else {
      next.add(category);
    }
    onChange({ ...settings, enabledCategories: Array.from(next) });
  };

  return (
    <View
      style={[styles.overlay, keyboardLift > 0 && { paddingBottom: keyboardLift }]}
      pointerEvents="box-none"
    >
      <Animated.View
        style={[
          styles.backdrop,
          {
            opacity: sheet.backdropOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, SHEET_BACKDROP_OPACITY],
            }),
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={sheet.requestClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            height: drawerHeight,
            paddingBottom: sheetBottomPad,
            transform: [{ translateY: sheet.translateY }],
          },
        ]}
      >
        <View {...sheet.panHandlers} collapsable={false}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.tabs}>
              {(
                [
                  ['filters', 'Filters'],
                  ['nearby', `Nearby (${nearbyTabCount(nearby.length)})`],
                  ['settings', 'Settings'],
                ] as Array<[DrawerTab, string]>
              ).map(([id, label]) => {
                const active = tab === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => selectTab(id)}
                    style={({ pressed }) => [
                      styles.tab,
                      (active || pressed) && styles.tabOn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        active && styles.tabTextOn,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={sheet.requestClose}>
              <Text style={styles.close}>Done</Text>
            </Pressable>
          </View>
        </View>

        {contentTab === 'filters' && (
        <View style={styles.tabPane}>
          <ScrollView
            style={styles.tabBody}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.section}>Visibility</Text>
            <View style={styles.segment}>
              <Pressable
                style={[styles.segmentOption, settings.hideBehindRidge && styles.segmentOn]}
                onPress={() => onChange({ ...settings, hideBehindRidge: true })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    settings.hideBehindRidge && styles.segmentTextOn,
                  ]}
                >
                  In sight only
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentOption, !settings.hideBehindRidge && styles.segmentOn]}
                onPress={() => onChange({ ...settings, hideBehindRidge: false })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    !settings.hideBehindRidge && styles.segmentTextOn,
                  ]}
                >
                  Include behind ridges
                </Text>
              </Pressable>
            </View>
            <Text style={styles.caption}>
              {settings.hideBehindRidge
                ? 'Shows landmarks with a clear view from where you stand.'
                : 'Also shows landmarks hidden by ridges, with dashed markers.'}
            </Text>

            <Text style={styles.section}>
              Max distance · {formatDistance(settings.maxDistanceMeters, settings.units)}
            </Text>
            <View style={styles.presetRow}>
              {DISTANCE_PRESETS.map((meters) => {
                const active = Math.abs(settings.maxDistanceMeters - meters) < 80;
                return (
                  <Pressable
                    key={meters}
                    style={[styles.preset, active && styles.presetOn]}
                    onPress={() => onChange({ ...settings, maxDistanceMeters: meters })}
                  >
                    <Text style={[styles.presetText, active && styles.presetTextOn]}>
                      {formatDistance(meters, settings.units)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Slider
              minimumValue={800}
              maximumValue={24140}
              value={settings.maxDistanceMeters}
              onValueChange={(value) =>
                onChange({ ...settings, maxDistanceMeters: Math.round(value) })
              }
              minimumTrackTintColor="#F0B429"
              maximumTrackTintColor="rgba(255,255,255,0.2)"
            />
            <Text style={styles.countSummary}>
              {formatLandmarkRangeSummary(
                counts,
                formatDistance(settings.maxDistanceMeters, settings.units),
                user != null,
              )}
            </Text>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionInline}>Categories</Text>
              <View style={styles.sectionActions}>
                <Pressable
                  onPress={() =>
                    onChange({ ...settings, enabledCategories: [...ALL_CATEGORIES] })
                  }
                >
                  <Text style={styles.sectionAction}>All</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    onChange({
                      ...settings,
                      enabledCategories: Array.from(defaultEnabledCategories(false)),
                    })
                  }
                >
                  <Text style={styles.sectionAction}>Reset</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.chips}>
              {ALL_CATEGORIES.map((category) => {
                const on = enabled.has(category);
                return (
                  <Pressable
                    key={category}
                    onPress={() => toggleCategory(category)}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <CategoryIcon category={category} size={14} />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {CATEGORY_LABELS[category]}
                    </Text>
                    <Text
                      style={[
                        styles.chipCount,
                        counts.categoryCounts[category] === 0 && styles.chipCountEmpty,
                      ]}
                    >
                      {counts.categoryCounts[category]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
        )}

        {contentTab === 'nearby' && (
        <View style={styles.tabPane}>
          <View style={styles.nearbyPane}>
            <View style={styles.searchWrap}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search landmarks…"
                placeholderTextColor="rgba(255,255,255,0.38)"
                style={styles.searchInput}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {query.length > 0 && (
                <Pressable onPress={() => setQuery('')} style={styles.searchClear}>
                  <Text style={styles.searchClearText}>×</Text>
                </Pressable>
              )}
            </View>
            <ScrollView
              style={styles.tabBody}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              {nearbyModel.matchCount === 0 ? (
                <Text style={styles.emptyNearby}>
                  {user
                    ? 'No matching landmarks in range.'
                    : 'Waiting for a location fix to list nearby landmarks.'}
                </Text>
              ) : nearbyModel.grouped ? (
                <>
                  <Text style={styles.nearbySection}>
                    In sight ({nearbyModel.inSightCount})
                  </Text>
                  {nearbyModel.inSight.length === 0 ? (
                    <Text style={styles.emptyNearby}>
                      {query.trim()
                        ? 'No in-sight matches for this search.'
                        : 'No in-sight landmarks in range.'}
                    </Text>
                  ) : (
                    nearbyModel.inSight.map((poi) => (
                      <NearbyRow
                        key={poi.id}
                        poi={poi}
                        units={settings.units}
                        onPress={() => onSelectPoi(poi)}
                      />
                    ))
                  )}
                  {nearbyModel.behindRidgeCount > 0 && (
                    <>
                      <Text style={styles.nearbySectionMuted}>
                        Behind ridges ({nearbyModel.behindRidgeCount})
                      </Text>
                      {nearbyModel.behindRidge.map((poi) => (
                        <NearbyRow
                          key={poi.id}
                          poi={poi}
                          units={settings.units}
                          muted
                          onPress={() => onSelectPoi(poi)}
                        />
                      ))}
                    </>
                  )}
                </>
              ) : (
                nearbyModel.unified.map((poi) => (
                  <NearbyRow
                    key={poi.id}
                    poi={poi}
                    units={settings.units}
                    muted={poi.behindRidge}
                    onPress={() => onSelectPoi(poi)}
                  />
                ))
              )}
            </ScrollView>
          </View>
        </View>
        )}

        {contentTab === 'settings' && (
        <View style={styles.tabPane}>
          <ScrollView
            style={styles.tabBody}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.section}>Park packs & offline maps</Text>
            <Text style={styles.packMeta}>
              {packName} · v{packVersion} · bundled, works without cell service
            </Text>
            {offlinePacks.map((pack) => {
              const estimate = estimateOfflineTopo(pack);
              const record = offlineRecords[pack.manifest.id];
              const phase = record?.phase ?? 'missing';
              return (
                <View key={pack.manifest.id} style={styles.offlineCard}>
                  <Text style={styles.rowLabel}>
                    {pack.manifest.name}
                    {pack.manifest.isDevPack ? ' · test' : ''}
                  </Text>
                  {phase === 'ready' ? (
                    <View style={styles.offlineRow}>
                      <Text style={styles.offlineReady}>
                        Offline map ready · {formatCacheSize(record?.bytes ?? 0)}
                      </Text>
                      <Pressable onPress={() => onRemoveTopo(pack.manifest.id)}>
                        <Text style={styles.offlineAction}>Remove</Text>
                      </Pressable>
                    </View>
                  ) : phase === 'downloading' ? (
                    <View>
                      <Text style={styles.hint}>
                        Downloading… {record?.percentage ?? 0}%
                      </Text>
                      <View style={styles.progressTrack}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${record?.percentage ?? 0}%` },
                          ]}
                        />
                      </View>
                      <Pressable onPress={() => onCancelTopo(pack.manifest.id)}>
                        <Text style={styles.offlineAction}>Cancel</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <View>
                      {phase === 'error' && (
                        <Text style={styles.hint}>{record?.error ?? 'Download failed'}</Text>
                      )}
                      <Pressable
                        style={styles.offlineButton}
                        onPress={() => onDownloadTopo(pack)}
                      >
                        <Text style={styles.offlineButtonText}>
                          {phase === 'error' ? 'Retry offline map' : 'Download Topo + Satellite'} · ~
                          {estimate.estimatedMb} MB
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}

            <Text style={styles.section}>Units</Text>
            <View style={styles.segment}>
              <Pressable
                style={[styles.segmentOption, settings.units === 'imperial' && styles.segmentOn]}
                onPress={() => onChange({ ...settings, units: 'imperial' })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    settings.units === 'imperial' && styles.segmentTextOn,
                  ]}
                >
                  Imperial (ft / mi)
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentOption, settings.units === 'metric' && styles.segmentOn]}
                onPress={() => onChange({ ...settings, units: 'metric' })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    settings.units === 'metric' && styles.segmentTextOn,
                  ]}
                >
                  Metric (m / km)
                </Text>
              </Pressable>
            </View>

            <Text style={styles.section}>Tools</Text>
            <Pressable style={styles.alignButton} onPress={onOpenAlign}>
              <Text style={styles.alignText}>Tap to Align</Text>
            </Pressable>
            <Pressable style={styles.alignButton} onPress={onOpenIntro}>
              <Text style={styles.alignText}>How HikAR works</Text>
            </Pressable>

            <Text style={styles.section}>Feedback</Text>
            <Pressable
              style={styles.alignButton}
              onPress={() => {
                Linking.openURL(
                  buildFeedbackFormUrl({
                    type: 'Bug report',
                    appInfo: formatFeedbackAppInfo(packName, Platform.OS),
                  }),
                ).catch(() => undefined);
              }}
            >
              <Text style={styles.alignText}>Report a bug or request a feature</Text>
            </Pressable>
            <Pressable
              style={styles.alignButton}
              onPress={() => {
                Linking.openURL(
                  buildFeedbackFormUrl({
                    type: 'Missing landmark (POI)',
                    coords: formatFeedbackCoords(liveUser ?? user),
                    appInfo: formatFeedbackAppInfo(packName, Platform.OS),
                  }),
                ).catch(() => undefined);
              }}
            >
              <Text style={styles.alignText}>Suggest a landmark (POI)</Text>
            </Pressable>

            <View style={styles.row}>
              <View>
                <Text style={styles.rowLabel}>Developer tools</Text>
                <Text style={styles.hint}>Mock GPS and debug overlay for indoor testing</Text>
              </View>
              <Switch
                value={settings.developerMode}
                onValueChange={(developerMode) =>
                  onChange({
                    ...settings,
                    developerMode,
                    mockLocation: developerMode ? settings.mockLocation : false,
                    showDebug: developerMode ? settings.showDebug : false,
                    showPackBounds: developerMode ? settings.showPackBounds : false,
                    showSunMoonPath: developerMode ? settings.showSunMoonPath : false,
                    enableDevPacks: developerMode ? settings.enableDevPacks : false,
                    packSelection: developerMode ? settings.packSelection : 'auto',
                  })
                }
              />
            </View>
            {settings.developerMode && (
              <>
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Mock location</Text>
                  <Switch
                    value={settings.mockLocation}
                    onValueChange={(mockLocation) => onChange({ ...settings, mockLocation })}
                  />
                </View>
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Debug overlay</Text>
                  <Switch
                    value={settings.showDebug}
                    onValueChange={(showDebug) => onChange({ ...settings, showDebug })}
                  />
                </View>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.rowLabel}>Show pack bounds</Text>
                    <Text style={styles.hint}>
                      Outline the active pack and offline topo buffer on the map
                    </Text>
                  </View>
                  <Switch
                    value={settings.showPackBounds}
                    onValueChange={(showPackBounds) =>
                      onChange({ ...settings, showPackBounds })
                    }
                  />
                </View>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.rowLabel}>Sun & Moon path</Text>
                    <Text style={styles.hint}>
                      Draw today’s sun and moon arcs on the camera view
                    </Text>
                  </View>
                  <Switch
                    value={settings.showSunMoonPath}
                    onValueChange={(showSunMoonPath) =>
                      onChange({ ...settings, showSunMoonPath })
                    }
                  />
                </View>
                <View style={styles.row}>
                  <View>
                    <Text style={styles.rowLabel}>Dev / test packs</Text>
                    <Text style={styles.hint}>
                      Show Aurora, IN and auto-switch by GPS bounding box
                    </Text>
                  </View>
                  <Switch
                    value={settings.enableDevPacks}
                    onValueChange={(enableDevPacks) =>
                      onChange({
                        ...settings,
                        enableDevPacks,
                        packSelection: enableDevPacks ? settings.packSelection : 'auto',
                      })
                    }
                  />
                </View>
                <FieldLogSettings settings={settings} onChange={onChange} />
                {settings.enableDevPacks && (
                  <View style={styles.packChoices}>
                    <Pressable
                      style={[styles.chip, settings.packSelection === 'auto' && styles.chipOn]}
                      onPress={() => onChange({ ...settings, packSelection: 'auto' })}
                    >
                      <Text style={styles.chipText}>Auto by GPS</Text>
                    </Pressable>
                    {availablePacks.map((item) => (
                      <Pressable
                        key={item.id}
                        style={[
                          styles.chip,
                          settings.packSelection === item.id && styles.chipOn,
                        ]}
                        onPress={() => onChange({ ...settings, packSelection: item.id })}
                      >
                        <Text style={styles.chipText}>
                          {item.name}
                          {item.isDevPack ? ' · test' : ''}
                          {activePackId === item.id ? ' · active' : ''}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </>
            )}

            <Text style={styles.originFooter}>Born in the Red River Gorge · 2024</Text>
          </ScrollView>
        </View>
        )}
      </Animated.View>
    </View>
  );
}

export const FilterSettingsSheet = memo(FilterSettingsSheetInner);

const NearbyRow = memo(function NearbyRow({
  poi,
  units,
  muted = false,
  onPress,
}: {
  poi: NearbyItem & { elevationDeltaMeters: number; behindRidge: boolean };
  units: AppSettings['units'];
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.nearbyRow, muted && styles.nearbyRowMuted]}
      onPress={onPress}
    >
      <CategoryIcon category={poi.category} size={16} />
      <View style={styles.nearbyCopy}>
        <Text style={[styles.nearbyName, muted && styles.nearbyNameMuted]}>
          {poi.name}
        </Text>
        <View style={styles.nearbyMetaRow}>
          <Text style={[styles.nearbyMeta, muted && styles.nearbyMetaMuted]}>
            {formatDistance(poi.distanceMeters, units)}
            {' · '}
          </Text>
          <ElevationDeltaBadge
            deltaMeters={poi.elevationDeltaMeters}
            units={units}
            color={muted ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.6)'}
          />
        </View>
      </View>
      {poi.behindRidge && <Text style={styles.behindTag}>Behind ridge</Text>}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 40,
    elevation: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  sheet: {
    backgroundColor: 'rgba(16, 20, 15, 0.96)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 10,
    overflow: 'hidden',
  },
  tabBody: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  tabPaneHidden: {
    display: 'none',
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginBottom: 12,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  tab: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 7,
    alignItems: 'center',
  },
  tabOn: {
    backgroundColor: '#F0B429',
  },
  tabText: {
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '700',
    fontSize: 12,
  },
  tabTextOn: {
    color: '#1a1404',
  },
  close: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 16,
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  nearbyPane: {
    flex: 1,
  },
  nearbySection: {
    color: 'rgba(255,255,255,0.55)',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.8,
    marginTop: 8,
    marginBottom: 4,
  },
  nearbySectionMuted: {
    color: 'rgba(255,255,255,0.42)',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.8,
    marginTop: 16,
    marginBottom: 4,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
    borderStyle: 'dashed',
  },
  section: {
    color: 'rgba(255,255,255,0.55)',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeader: {
    marginTop: 18,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionInline: {
    color: 'rgba(255,255,255,0.55)',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.8,
  },
  sectionActions: {
    flexDirection: 'row',
    gap: 14,
  },
  sectionAction: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 13,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segmentOption: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  segmentOn: {
    backgroundColor: 'rgba(240,180,41,0.22)',
  },
  segmentText: {
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
  },
  segmentTextOn: {
    color: '#F0B429',
  },
  caption: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.58)',
    fontSize: 12,
    lineHeight: 16,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  preset: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  presetOn: {
    backgroundColor: 'rgba(240,180,41,0.22)',
  },
  presetText: {
    color: 'rgba(255,255,255,0.78)',
    fontWeight: '700',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  presetTextOn: {
    color: '#F0B429',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  chipOn: {
    backgroundColor: 'rgba(240,180,41,0.22)',
  },
  chipText: {
    color: '#fff',
    fontWeight: '600',
  },
  chipCount: {
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    minWidth: 14,
    textAlign: 'right',
  },
  chipCountEmpty: {
    opacity: 0.4,
  },
  countSummary: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  searchWrap: {
    marginHorizontal: 18,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    paddingVertical: 10,
    fontSize: 15,
  },
  searchClear: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  searchClearText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 20,
    fontWeight: '700',
  },
  emptyNearby: {
    color: 'rgba(255,255,255,0.6)',
    marginTop: 12,
  },
  row: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  rowLabel: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
    maxWidth: 240,
  },
  alignButton: {
    marginTop: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  originFooter: {
    color: 'rgba(255,255,255,0.38)',
    textAlign: 'center',
    fontSize: 12,
    marginTop: 28,
    marginBottom: 12,
  },
  alignText: {
    color: '#fff',
    fontWeight: '700',
  },
  nearbyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  nearbyRowMuted: {
    opacity: 0.72,
    borderBottomColor: 'rgba(255,255,255,0.12)',
    borderStyle: 'dashed',
  },
  nearbyCopy: {
    flex: 1,
  },
  nearbyName: {
    color: '#fff',
    fontWeight: '600',
  },
  nearbyNameMuted: {
    color: 'rgba(255,255,255,0.78)',
  },
  nearbyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  nearbyMeta: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  nearbyMetaMuted: {
    color: 'rgba(255,255,255,0.48)',
  },
  behindTag: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11,
    fontWeight: '700',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  packMeta: {
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 20,
  },
  packChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  offlineCard: {
    marginTop: 12,
    backgroundColor: '#1b2618',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  offlineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  offlineReady: {
    color: '#F0B429',
    fontWeight: '700',
    flex: 1,
  },
  offlineAction: {
    color: '#F0B429',
    fontWeight: '700',
    marginTop: 6,
  },
  offlineButton: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(240,180,41,0.16)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  offlineButtonText: {
    color: '#F0B429',
    fontWeight: '700',
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginTop: 6,
  },
  progressFill: {
    height: 6,
    backgroundColor: '#F0B429',
  },
});
