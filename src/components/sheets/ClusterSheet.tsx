import React, { memo, useRef } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { clusterPickerRows } from '../../ar/clusterPicker';
import { formatDistance } from '../../geo/units';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { CategoryIcon } from '../icons/CategoryIcon';
import { ElevationDeltaBadge } from '../icons/ElevationDeltaBadge';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import { SHEET_BACKDROP_OPACITY } from '../../gestures/sheetMotion';

interface ClusterSheetProps {
  items: ProjectedPoi[] | null;
  units: UnitsSystem;
  onClose: () => void;
  onSelect: (item: ProjectedPoi) => void;
}

function ClusterSheetInner({ items, units, onClose, onSelect }: ClusterSheetProps) {
  const insets = useSafeAreaInsets();
  const lastItems = useRef<ProjectedPoi[] | null>(items);
  if (items && items.length > 0) {
    lastItems.current = items;
  }
  const visible = Boolean(items && items.length > 0);
  const sheet = useAnimatedBottomSheet({
    visible,
    onClose,
  });
  const presented = visible ? items : lastItems.current;
  if (!sheet.mounted || !presented || presented.length === 0) {
    return null;
  }

  const rows = clusterPickerRows(presented);

  return (
    <View style={styles.backdrop}>
      <Animated.View
        style={[
          styles.backdropFill,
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
            <Text style={styles.title}>{rows.length} landmarks</Text>
            <Pressable onPress={sheet.requestClose}>
              <Text style={styles.close}>Done</Text>
            </Pressable>
          </View>
        </View>
        <ScrollView>
          {rows.map((row) => (
            <Pressable
              key={row.id}
              style={styles.row}
              onPress={() => onSelect(row.item)}
            >
              <CategoryIcon category={row.category} size={16} />
              <View style={styles.copy}>
                <Text style={styles.name}>{row.name}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.meta}>
                    {formatDistance(row.distanceMeters, units)}
                    {' · '}
                  </Text>
                  <ElevationDeltaBadge
                    deltaMeters={row.elevationDeltaMeters}
                    units={units}
                    color="rgba(255,255,255,0.62)"
                  />
                  {row.behindRidge ? (
                    <Text style={styles.meta}> · Behind ridge</Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

export const ClusterSheet = memo(ClusterSheetInner);

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 40,
    elevation: 24,
  },
  backdropFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  sheet: {
    maxHeight: '62%',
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  close: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  copy: {
    flex: 1,
  },
  name: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    flexWrap: 'wrap',
  },
  meta: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 12,
  },
});
