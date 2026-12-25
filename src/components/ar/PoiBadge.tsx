import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { formatDistance, formatElevationDelta } from '../../geo/units';
import { CategoryIcon } from '../icons/CategoryIcon';
import { CATEGORY_COLORS } from '../../types';
import { LaidOutMarker } from '../../ar/declutter';

interface PoiBadgeProps {
  layout: LaidOutMarker;
  units: UnitsSystem;
  selected?: boolean;
  dimmed?: boolean;
  onPress: (item: ProjectedPoi) => void;
}

export function PoiBadge({
  layout,
  units,
  selected = false,
  dimmed = false,
  onPress,
}: PoiBadgeProps) {
  const item = layout.item;
  if (!item) {
    return null;
  }

  if (layout.kind === 'dot' || !item.visible) {
    return (
      <>
        {layout.showLeader && (
          <View
            pointerEvents="none"
            style={[
              styles.leader,
              {
                left: layout.anchorX,
                top: Math.min(layout.y, layout.anchorY),
                height: Math.abs(layout.anchorY - layout.y),
              },
            ]}
          />
        )}
        <Pressable
          onPress={() => onPress(item)}
          hitSlop={10}
          style={[
            styles.dotWrap,
            {
              left: layout.x - 14,
              top: layout.y - 14,
              opacity: dimmed ? 0.38 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.dot,
              { backgroundColor: CATEGORY_COLORS[item.poi.category] },
              selected && styles.dotSelected,
            ]}
          />
        </Pressable>
      </>
    );
  }

  return (
    <>
      <View
        pointerEvents="none"
        style={[
          styles.anchor,
          {
            left: layout.anchorX - 3,
            top: layout.anchorY - 3,
            backgroundColor: CATEGORY_COLORS[item.poi.category],
            opacity: dimmed ? 0.35 : 0.9,
          },
        ]}
      />
      {layout.showLeader && (
        <View
          pointerEvents="none"
          style={[
            styles.leader,
            {
              left: layout.anchorX,
              top: Math.min(layout.y + 20, layout.anchorY),
              height: Math.abs(layout.anchorY - (layout.y + 20)),
            },
          ]}
        />
      )}
      <Pressable
        onPress={() => onPress(item)}
        style={[
          styles.badge,
          {
            left: layout.x - 84,
            top: layout.y - 20,
            opacity: dimmed ? 0.42 : 1,
          },
          selected && styles.badgeSelected,
        ]}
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
    </>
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
  badgeSelected: {
    borderWidth: 2,
    borderColor: '#F0B429',
    backgroundColor: 'rgba(18,16,8,0.88)',
    transform: [{ scale: 1.04 }],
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
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.7,
  },
  dotSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    opacity: 1,
    borderWidth: 2,
    borderColor: '#F0B429',
  },
  anchor: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  leader: {
    position: 'absolute',
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
});
