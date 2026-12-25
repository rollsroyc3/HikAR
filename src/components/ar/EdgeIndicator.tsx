import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { CATEGORY_COLORS } from '../../types';
import {
  formatEdgeIndicatorDistance,
  LaidOutEdgeIndicator,
} from '../../ar/edgeIndicators';
import { CategoryIcon } from '../icons/CategoryIcon';

interface EdgeIndicatorProps {
  indicator: LaidOutEdgeIndicator;
  units: UnitsSystem;
  onPress: (item: ProjectedPoi) => void;
}

export function EdgeIndicator({ indicator, units, onPress }: EdgeIndicatorProps) {
  const { item, side, x, y } = indicator;
  const tint = CATEGORY_COLORS[item.poi.category];

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.pill, { left: x, top: y }]}
    >
      {side === 'left' && <Text style={[styles.chevron, { color: tint }]}>‹</Text>}
      <View style={styles.icon}>
        <CategoryIcon category={item.poi.category} size={14} />
      </View>
      <Text style={styles.distance} numberOfLines={1}>
        {formatEdgeIndicatorDistance(item.distanceMeters, units)}
      </Text>
      {side === 'right' && <Text style={[styles.chevron, { color: tint }]}>›</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    width: 92,
    height: 32,
    borderRadius: 16,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  chevron: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
  },
  icon: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  distance: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
});
