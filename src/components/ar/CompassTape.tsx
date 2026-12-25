import React, { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buildCompassTapeTicks } from '../../geo/compassTape';

interface CompassTapeProps {
  headingDeg: number;
}

export function CompassTape({ headingDeg }: CompassTapeProps) {
  const lastGoodHeading = useRef(0);
  if (Number.isFinite(headingDeg)) {
    lastGoodHeading.current = headingDeg;
  }
  const ticks = buildCompassTapeTicks(lastGoodHeading.current);

  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.tape}>
        {ticks.map((tick) => (
          <View key={tick.offset} style={styles.tickCol}>
            <View style={[styles.tick, tick.major && styles.tickMajor]} />
            <Text style={[styles.label, tick.center && styles.labelCenter]}>
              {tick.label}
            </Text>
          </View>
        ))}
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
