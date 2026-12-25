import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ProjectedPoi } from '../../types';
import { CATEGORY_COLORS } from '../../types';
import { LaidOutEdgeIndicator } from '../../ar/edgeIndicators';

interface EdgeIndicatorProps {
  indicator: LaidOutEdgeIndicator;
  onPress: (item: ProjectedPoi) => void;
}

export function EdgeIndicator({ indicator, onPress }: EdgeIndicatorProps) {
  const { item, side, x, y } = indicator;

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.wrap, { left: x, top: y }]}
    >
      <Text style={[styles.arrow, { color: CATEGORY_COLORS[item.poi.category] }]}>
        {side === 'left' ? '‹' : '›'}
      </Text>
      <Text style={styles.label} numberOfLines={1}>
        {item.poi.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    width: 72,
    height: 44,
    alignItems: 'center',
  },
  arrow: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
  label: {
    marginTop: 1,
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
});
