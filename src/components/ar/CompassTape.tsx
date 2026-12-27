import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { buildCompassTapeTicks } from '../../geo/compassTape';
import { formatBearing } from '../../geo/units';
import { normalizeHeading } from '../../geo/angles';
import { WarningTriangleIcon } from '../icons/WarningTriangleIcon';

interface CompassTapeProps {
  headingDeg: number;
  accuracyAlert?: boolean;
  onPressAlert?: () => void;
}

const TAPE_HEIGHT = 36;
const LABEL_HEIGHT = 14;
const TICK_SLOT_HEIGHT = 10;
const READOUT_HEIGHT = 24;
const WRAP_HEIGHT = TAPE_HEIGHT + 8 + READOUT_HEIGHT;

export function CompassTape({
  headingDeg,
  accuracyAlert = false,
  onPressAlert,
}: CompassTapeProps) {
  const lastGoodHeading = useRef(0);
  if (Number.isFinite(headingDeg)) {
    lastGoodHeading.current = headingDeg;
  }
  const heading = lastGoodHeading.current;
  const ticks = buildCompassTapeTicks(heading);

  return (
    <View style={styles.wrap} pointerEvents={accuracyAlert ? 'box-none' : 'none'}>
      <View style={styles.tape}>
        {ticks.map((tick) => (
          <View key={tick.offset} style={styles.tickCol}>
            <View style={styles.tickSlot}>
              <View style={[styles.tick, tick.major && styles.tickMajor]} />
            </View>
            <Text
              numberOfLines={1}
              style={[styles.label, tick.center && styles.labelCenter]}
            >
              {tick.label}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.caret} />
      {accuracyAlert ? (
        <Pressable onPress={onPressAlert} style={[styles.readout, styles.readoutAlert]}>
          <WarningTriangleIcon size={12} />
          <Text numberOfLines={1} style={[styles.readoutText, styles.readoutTextAlert]}>
            {formatBearing(normalizeHeading(heading))}
          </Text>
        </Pressable>
      ) : (
        <View style={styles.readout}>
          <Text numberOfLines={1} style={styles.readoutText}>
            {formatBearing(normalizeHeading(heading))}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: WRAP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  tape: {
    height: TAPE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8,10,8,0.38)',
    borderRadius: 16,
    paddingHorizontal: 8,
    overflow: 'hidden',
  },
  tickCol: {
    width: 32,
    height: TAPE_HEIGHT,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickSlot: {
    height: TICK_SLOT_HEIGHT,
    justifyContent: 'flex-end',
    marginBottom: 2,
  },
  tick: {
    width: 1,
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  tickMajor: {
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  label: {
    width: 32,
    height: LABEL_HEIGHT,
    lineHeight: LABEL_HEIGHT,
    flexShrink: 0,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    includeFontPadding: false,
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
  readout: {
    marginTop: 4,
    height: READOUT_HEIGHT,
    minWidth: 84,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,10,8,0.42)',
    flexDirection: 'row',
    gap: 5,
  },
  readoutAlert: {
    borderWidth: 1,
    borderColor: '#F0B429',
    backgroundColor: 'rgba(240,180,41,0.18)',
  },
  readoutTextAlert: {
    color: '#F0B429',
  },
  readoutText: {
    height: 16,
    lineHeight: 16,
    minWidth: 64,
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
});
