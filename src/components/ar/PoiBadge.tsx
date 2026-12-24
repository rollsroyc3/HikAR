import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { formatDistance, formatElevationDelta } from '../../geo/units';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CATEGORY_COLORS } from '../../types';

interface PoiBadgeProps {
  item: ProjectedPoi;
  units: UnitsSystem;
  onPress: (item: ProjectedPoi) => void;
}

export function PoiBadge({ item, units, onPress }: PoiBadgeProps) {
  if (!item.visible) {
    return (
      <Pressable
        onPress={() => onPress(item)}
        style={[styles.dotWrap, { left: item.x - 8, top: item.y - 8 }]}
      >
        <View
          style={[
            styles.dot,
            { backgroundColor: CATEGORY_COLORS[item.poi.category] },
          ]}
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.badge, { left: item.x - 78, top: item.y - 18 }]}
    >
      <CategoryIcon category={item.poi.category} size={14} />
      <View style={styles.copy}>
        <Text style={styles.name} numberOfLines={1}>
          {item.poi.name}
        </Text>
        <Text style={styles.meta}>
          {formatDistance(item.distanceMeters, units)} ·{' '}
          {formatElevationDelta(item.elevationDeltaMeters, units)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    minWidth: 156,
    maxWidth: 196,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(10,12,10,0.72)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  copy: {
    flex: 1,
  },
  name: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  meta: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
    marginTop: 1,
  },
  dotWrap: {
    position: 'absolute',
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.7,
  },
});
