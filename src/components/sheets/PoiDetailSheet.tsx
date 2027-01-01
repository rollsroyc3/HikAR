import React, { memo, useRef } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { UnitsSystem } from '../../types';
import {
  formatBearing,
  formatDistance,
  formatElevationAbsolute,
} from '../../geo/units';
import { ElevationDeltaBadge } from '../icons/ElevationDeltaBadge';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CATEGORY_LABELS } from '../../types';
import { PoiDetailModel, formatPoiDetailDistance } from '../../ar/poiDetail';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import { SHEET_BACKDROP_OPACITY } from '../../gestures/sheetMotion';

interface PoiDetailSheetProps {
  item: PoiDetailModel | null;
  units: UnitsSystem;
  primaryActionLabel: string;
  onClose: () => void;
  onPrimaryAction: (item: PoiDetailModel) => void;
}

function PoiDetailSheetInner({
  item,
  units,
  primaryActionLabel,
  onClose,
  onPrimaryAction,
}: PoiDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const lastItem = useRef<PoiDetailModel | null>(item);
  if (item) {
    lastItem.current = item;
  }
  const sheet = useAnimatedBottomSheet({
    visible: item != null,
    onClose,
  });
  const presented = item ?? lastItem.current;

  if (!sheet.mounted || !presented) {
    return null;
  }

  const coords = `${presented.poi.latitude.toFixed(5)}, ${presented.poi.longitude.toFixed(5)}`;

  return (
    <View style={styles.overlay} pointerEvents="box-none">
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
            paddingBottom: bottomOverlayPadding(insets.bottom, 16),
            transform: [{ translateY: sheet.translateY }],
          },
        ]}
      >
        <View {...sheet.panHandlers} collapsable={false}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <CategoryIcon category={presented.poi.category} size={22} />
            <View style={styles.headerCopy}>
              <Text style={styles.name}>{presented.poi.name}</Text>
              <Text style={styles.category}>
                {CATEGORY_LABELS[presented.poi.category]}
              </Text>
            </View>
            <Pressable onPress={sheet.requestClose} style={styles.close}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.stats}>
          <Stat
            label="Distance"
            value={formatPoiDetailDistance(presented.distanceMeters, (meters) =>
              formatDistance(meters, units),
            )}
          />
          <Stat
            label="Elevation"
            value={formatElevationAbsolute(presented.elevationMeters, units)}
            detail={
              presented.elevationDeltaMeters == null ? undefined : (
                <ElevationDeltaBadge
                  deltaMeters={presented.elevationDeltaMeters}
                  units={units}
                  color="rgba(255,255,255,0.65)"
                />
              )
            }
          />
          <Stat
            label="Bearing"
            value={
              presented.bearingDeg == null ? '—' : formatBearing(presented.bearingDeg)
            }
          />
        </View>
        <Text style={styles.status}>
          {presented.visible == null
            ? 'Location needed for visibility'
            : presented.visible
              ? 'Visible from here'
              : 'Behind ridge / terrain'}
        </Text>
        <ScrollView style={styles.noteScroll} nestedScrollEnabled>
          <Text style={styles.note}>{presented.poi.note}</Text>
        </ScrollView>
        <View style={styles.actions}>
          <Pressable
            style={styles.primary}
            onPress={() => onPrimaryAction(presented)}
          >
            <Text style={styles.primaryText}>{primaryActionLabel}</Text>
          </Pressable>
          <Pressable
            style={styles.secondary}
            onPress={() => Clipboard.setString(coords)}
          >
            <Text style={styles.secondaryText}>Copy Coords</Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

export const PoiDetailSheet = memo(PoiDetailSheetInner);

function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: React.ReactNode;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      {detail ? <View style={styles.statDetailWrap}>{detail}</View> : null}
    </View>
  );
}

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
    gap: 12,
    marginTop: 16,
  },
  stat: {
    flex: 1,
    minWidth: 0,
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
    fontVariant: ['tabular-nums'],
  },
  statDetailWrap: {
    marginTop: 2,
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
