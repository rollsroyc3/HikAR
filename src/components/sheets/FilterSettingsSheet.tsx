import React from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import {
  ALL_CATEGORIES,
  CATEGORY_LABELS,
  ElevationGrid,
  LatLon,
  ParkPack,
  PoiCategory,
  PointOfInterest,
  UnitsSystem,
} from '../../types';
import { formatDistance } from '../../geo/units';
import { CategoryIcon } from '../icons/CategoryIcon';
import { AppSettings } from '../../storage/settings';
import {
  countLandmarks,
  formatLandmarkRangeSummary,
} from '../../ar/landmarkCounts';
import { estimateOfflineTopo, formatCacheSize } from '../../map/offlineBounds';
import { OfflineCacheRecord } from '../../services/offlineMaps';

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

export function FilterSettingsSheet({
  visible,
  settings,
  nearby,
  pois,
  dem,
  user,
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
    swipeEnabled: false,
  });

  if (!sheet.mounted) {
    return null;
  }

  const enabled = new Set(settings.enabledCategories);
  const counts = countLandmarks({
    pois,
    user,
    userElevationM,
    dem,
    maxDistanceMeters: settings.maxDistanceMeters,
    enabledCategories: enabled,
    hideBehindRidge: settings.hideBehindRidge,
  });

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
    <Animated.View
      style={[
        styles.sheet,
        {
          paddingTop: Math.max(insets.top, 24) + 12,
          transform: [{ translateY: sheet.translateY }],
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Filters & Settings</Text>
        <Pressable onPress={sheet.requestClose}>
          <Text style={styles.close}>Done</Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomOverlayPadding(insets.bottom, 24) },
        ]}
      >
        <Text style={styles.section}>Categories</Text>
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

        <Text style={styles.section}>
          Max distance · {formatDistance(settings.maxDistanceMeters, settings.units)}
        </Text>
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

        <View style={styles.row}>
          <Text style={styles.rowLabel}>Units</Text>
          <Pressable
            onPress={() =>
              onChange({
                ...settings,
                units: settings.units === 'imperial' ? 'metric' : 'imperial',
              })
            }
            style={styles.unitToggle}
          >
            <Text style={styles.unitText}>
              {settings.units === 'imperial' ? 'mi / ft' : 'km / m'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <View>
            <Text style={styles.rowLabel}>Hide behind-ridge</Text>
            <Text style={styles.hint}>Show only landmarks with a clear line of sight</Text>
          </View>
          <Switch
            value={settings.hideBehindRidge}
            onValueChange={(hideBehindRidge) => onChange({ ...settings, hideBehindRidge })}
          />
        </View>

        <Pressable style={styles.alignButton} onPress={onOpenAlign}>
          <Text style={styles.alignText}>Tap to Align compass</Text>
        </Pressable>

        <Pressable style={styles.alignButton} onPress={onOpenIntro}>
          <Text style={styles.alignText}>How HikAR works</Text>
        </Pressable>

        <Text style={styles.section}>Nearby</Text>
        {nearby.slice(0, 18).map((poi) => (
          <Pressable
            key={poi.id}
            style={styles.nearbyRow}
            onPress={() => onSelectPoi(poi)}
          >
            <CategoryIcon category={poi.category} size={14} />
            <Text style={styles.nearbyName}>{poi.name}</Text>
            <Text style={styles.nearbyDist}>
              {formatDistance(poi.distanceMeters, settings.units)}
            </Text>
          </Pressable>
        ))}

        <Text style={styles.section}>Offline pack</Text>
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
                    Offline topo ready · {formatCacheSize(record?.bytes ?? 0)}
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
                      {phase === 'error' ? 'Retry offline topo' : 'Download offline topo'} · ~
                      {estimate.estimatedMb} MB
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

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
                <Text style={styles.hint}>Outline the active pack and offline topo buffer on the map</Text>
              </View>
              <Switch
                value={settings.showPackBounds}
                onValueChange={(showPackBounds) => onChange({ ...settings, showPackBounds })}
              />
            </View>
            <View style={styles.row}>
              <View>
                <Text style={styles.rowLabel}>Dev / test packs</Text>
                <Text style={styles.hint}>Show Aurora, IN and auto-switch by GPS bounding box</Text>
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
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(10,12,10,0.96)',
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  close: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 16,
  },
  content: {
    paddingHorizontal: 18,
  },
  section: {
    color: 'rgba(255,255,255,0.55)',
    textTransform: 'uppercase',
    fontSize: 12,
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 10,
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
  unitToggle: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  unitText: {
    color: '#fff',
    fontWeight: '700',
  },
  alignButton: {
    marginTop: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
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
  nearbyName: {
    color: '#fff',
    flex: 1,
    fontWeight: '600',
  },
  nearbyDist: {
    color: 'rgba(255,255,255,0.6)',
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
