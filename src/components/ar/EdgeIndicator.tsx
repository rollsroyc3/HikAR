import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi, UnitsSystem } from '../../types';
import { CATEGORY_COLORS } from '../../types';
import {
  EDGE_INDICATOR_HEIGHT,
  EDGE_INDICATOR_WIDTH,
  edgeIndicatorAppearance,
  formatEdgeIndicatorDistance,
  LaidOutEdgeIndicator,
} from '../../ar/edgeIndicators';
import { CategoryIcon } from '../icons/CategoryIcon';

interface EdgeIndicatorProps {
  indicator: LaidOutEdgeIndicator;
  units: UnitsSystem;
  dimmed?: boolean;
  onPress: (item: ProjectedPoi) => void;
}

export function EdgeIndicator({
  indicator,
  units,
  dimmed = false,
  onPress,
}: EdgeIndicatorProps) {
  const { item, side, x, y } = indicator;
  const tint = CATEGORY_COLORS[item.poi.category];
  const appearance = edgeIndicatorAppearance(item.visible);

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[
        styles.pill,
        appearance.behindRidge && styles.pillBehind,
        {
          left: x,
          top: y,
          opacity: dimmed ? 0.42 : appearance.opacity,
          borderStyle: appearance.borderStyle,
        },
      ]}
    >
      {side === 'left' && <Text style={[styles.chevron, { color: tint }]}>‹</Text>}
      <View style={styles.icon} collapsable={false}>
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
    width: EDGE_INDICATOR_WIDTH,
    height: EDGE_INDICATOR_HEIGHT,
    borderRadius: 16,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
    borderStyle: 'solid',
    overflow: 'hidden',
  },
  pillBehind: {
    backgroundColor: 'rgba(10,12,10,0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    borderStyle: 'dashed',
  },
  chevron: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
    flexShrink: 0,
    width: 10,
    textAlign: 'center',
  },
  icon: {
    width: 14,
    height: 14,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  distance: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
});
