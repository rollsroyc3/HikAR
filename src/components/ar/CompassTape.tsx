import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { normalizeHeading } from '../../geo/angles';

interface CompassTapeProps {
  headingDeg: number;
}

const TICKS = [-60, -45, -30, -15, 0, 15, 30, 45, 60];

function labelFor(heading: number): string {
  const h = Math.round(normalizeHeading(heading));
  if (h % 90 === 0) {
    return ['N', 'E', 'S', 'W'][h / 90] ?? `${h}`;
  }
  if (h % 45 === 0) {
    return ['NE', 'SE', 'SW', 'NW'][((h - 45) / 90) | 0] ?? `${h}`;
  }
  return `${h}`;
}

export function CompassTape({ headingDeg }: CompassTapeProps) {
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.tape}>
        {TICKS.map((offset) => {
          const heading = headingDeg + offset;
          const major = Math.round(normalizeHeading(heading)) % 45 === 0;
          return (
            <View key={offset} style={styles.tickCol}>
              <View style={[styles.tick, major && styles.tickMajor]} />
              <Text style={[styles.label, offset === 0 && styles.labelCenter]}>
                {labelFor(heading)}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.caret} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  tape: {
    flexDirection: 'row',
    backgroundColor: 'rgba(8,10,8,0.38)',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  tickCol: {
    width: 28,
    alignItems: 'center',
  },
  tick: {
    width: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginBottom: 3,
  },
  tickMajor: {
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  label: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '600',
  },
  labelCenter: {
    color: '#fff',
  },
  caret: {
    width: 0,
    height: 0,
    marginTop: 2,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#fff',
  },
});
