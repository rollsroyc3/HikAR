import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { formatDistance } from '../../geo/units';
import { CategoryIcon } from '../icons/CategoryIcon';
import { ElevationDeltaBadge } from '../icons/ElevationDeltaBadge';
import { CATEGORY_COLORS } from '../../types';
import { LABEL_HEIGHT, LaidOutMarker } from '../../ar/declutter';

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

  if ((layout.kind === 'dot' || !item.visible) && !selected) {
    const behindRidge = !item.visible;
    return (
      <>
        <Pressable
          onPress={() => onPress(item)}
          hitSlop={8}
          style={[
            styles.chipWrap,
            {
              left: layout.x - 14,
              top: layout.y - 14,
              opacity: dimmed ? 0.32 : behindRidge ? 0.6 : 0.82,
            },
          ]}
        >
          <View
            style={[
              styles.chip,
              behindRidge && styles.chipBehind,
              {
                borderColor: behindRidge
                  ? 'rgba(255,255,255,0.45)'
                  : CATEGORY_COLORS[item.poi.category],
              },
            ]}
          >
            <CategoryIcon category={item.poi.category} size={14} />
          </View>
        </Pressable>
      </>
    );
  }

  return (
    <>
      {layout.showLeader ? (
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
      ) : null}
      <Pressable
        onPress={() => onPress(item)}
        style={[
          styles.badge,
          {
            left: layout.x - 84,
            top: layout.y - LABEL_HEIGHT / 2,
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
          <View style={styles.metaRow}>
            <Text style={styles.meta}>
              {formatDistance(item.distanceMeters, units)}
              {' · '}
            </Text>
            <ElevationDeltaBadge
              deltaMeters={item.elevationDeltaMeters}
              units={units}
            />
          </View>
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
    minHeight: LABEL_HEIGHT,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: 'rgba(10,12,10,0.88)',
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 1,
  },
  meta: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11,
  },
  chipWrap: {
    position: 'absolute',
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: 1,
  },
  chipBehind: {
    borderStyle: 'dashed',
    backgroundColor: 'rgba(10,12,10,0.62)',
  },
  anchor: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

export function MarkerLeader({ layout }: { layout: LaidOutMarker }) {
  if (!layout.showLeader || layout.kind !== 'label') {
    return null;
  }
  const labelOffset = layout.kind === 'label' ? LABEL_HEIGHT / 2 : 0;
  const endY = layout.y + (layout.y >= layout.anchorY ? -labelOffset : labelOffset);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: layout.anchorX,
        top: Math.min(endY, layout.anchorY),
        width: 1,
        height: Math.abs(layout.anchorY - endY),
        backgroundColor: 'rgba(255,255,255,0.55)',
        zIndex: 0,
      }}
    />
  );
}
