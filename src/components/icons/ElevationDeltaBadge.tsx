import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { UnitsSystem } from '../../types';
import {
  elevationSlopeDirection,
  formatSignedElevationDelta,
} from '../../geo/units';
import { ElevationSlopeIcon } from './ElevationSlopeIcon';

interface ElevationDeltaBadgeProps {
  deltaMeters: number;
  units: UnitsSystem;
  color?: string;
  iconColor?: string;
  size?: number;
}

export function ElevationDeltaBadge({
  deltaMeters,
  units,
  color = 'rgba(255,255,255,0.72)',
  iconColor,
  size = 12,
}: ElevationDeltaBadgeProps) {
  const slope = elevationSlopeDirection(deltaMeters, units);
  return (
    <View style={styles.row}>
      <ElevationSlopeIcon slope={slope} size={size} color={iconColor} />
      <Text style={[styles.value, { color }]}>
        {formatSignedElevationDelta(deltaMeters, units)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  value: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
