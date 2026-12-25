import React from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSwipeDismiss } from '../../gestures/useSwipeDismiss';
import Clipboard from '@react-native-clipboard/clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { ProjectedPoi, UnitsSystem } from '../../types';
import {
  formatBearing,
  formatDistance,
  formatElevationAbsolute,
  formatElevationDelta,
} from '../../geo/units';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CATEGORY_LABELS } from '../../types';

interface PoiDetailSheetProps {
  item: ProjectedPoi | null;
  units: UnitsSystem;
  onClose: () => void;
  onShowOnMap: (item: ProjectedPoi) => void;
}

export function PoiDetailSheet({
  item,
  units,
  onClose,
  onShowOnMap,
}: PoiDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const swipe = useSwipeDismiss(onClose);

  if (!item) {
    return null;
  }

  const coords = `${item.poi.latitude.toFixed(5)}, ${item.poi.longitude.toFixed(5)}`;

  return (
    <Animated.View
      style={[
        styles.sheet,
        {
          paddingBottom: bottomOverlayPadding(insets.bottom, 16),
          transform: [{ translateY: swipe.translateY }],
        },
      ]}
    >
      <View {...swipe.panHandlers} collapsable={false}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <CategoryIcon category={item.poi.category} size={22} />
          <View style={styles.headerCopy}>
            <Text style={styles.name}>{item.poi.name}</Text>
            <Text style={styles.category}>{CATEGORY_LABELS[item.poi.category]}</Text>
          </View>
          <Pressable onPress={onClose} style={styles.close}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.stats}>
        <Stat label="Distance" value={formatDistance(item.distanceMeters, units)} />
        <Stat
          label="Elev Δ"
          value={`${formatElevationAbsolute(item.elevationMeters, units)} (${formatElevationDelta(item.elevationDeltaMeters, units)})`}
        />
        <Stat label="Bearing" value={formatBearing(item.bearingDeg)} />
      </View>
      <Text style={styles.status}>
        {item.visible ? 'Visible from here' : 'Behind ridge / terrain'}
      </Text>
      <ScrollView style={styles.noteScroll} nestedScrollEnabled>
        <Text style={styles.note}>{item.poi.note}</Text>
      </ScrollView>
      <View style={styles.actions}>
        <Pressable style={styles.primary} onPress={() => onShowOnMap(item)}>
          <Text style={styles.primaryText}>Show on Map</Text>
        </Pressable>
        <Pressable
          style={styles.secondary}
          onPress={() => Clipboard.setString(coords)}
        >
          <Text style={styles.secondaryText}>Copy Coords</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(12,14,12,0.94)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerCopy: {
    flex: 1,
  },
  name: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  category: {
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  closeText: {
    color: '#fff',
    fontSize: 16,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  stat: {
    flex: 1,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    textTransform: 'uppercase',
  },
  statValue: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 3,
  },
  status: {
    marginTop: 14,
    color: '#F0B429',
    fontWeight: '700',
  },
  noteScroll: {
    marginTop: 8,
    maxHeight: 96,
  },
  note: {
    color: 'rgba(255,255,255,0.78)',
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  primary: {
    flex: 1,
    backgroundColor: '#F0B429',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: {
    color: '#1a1404',
    fontWeight: '800',
  },
  secondary: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: {
    color: '#fff',
    fontWeight: '700',
  },
});
