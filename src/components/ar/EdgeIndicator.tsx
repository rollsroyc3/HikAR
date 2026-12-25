import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { ProjectedPoi } from '../../types';
import { CATEGORY_COLORS } from '../../types';
import { clamp } from '../../geo/angles';

interface EdgeIndicatorProps {
  item: ProjectedPoi;
  screenWidth: number;
  screenHeight: number;
  onPress: (item: ProjectedPoi) => void;
}

export function EdgeIndicator({
  item,
  screenWidth,
  screenHeight,
  onPress,
}: EdgeIndicatorProps) {
  const side = item.edgeSide ?? (item.signedDeltaDeg < 0 ? 'left' : 'right');
  const top = clamp(item.y, 88, screenHeight - 120) - 16;
  const left = side === 'left' ? 8 : screenWidth - 80;

  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.wrap, { left, top }]}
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
    alignItems: 'center',
  },
  arrow: {
    fontSize: 28,
    lineHeight: 30,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
  label: {
    marginTop: 2,
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
});
