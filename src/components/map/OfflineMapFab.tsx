import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { MAP_HUD_BUTTON } from '../../map/mapHud';
import { OfflineMapFabState } from '../../map/offlineMapUi';
import { DownloadTopoIcon } from '../icons/MapHudIcons';

interface OfflineMapFabProps {
  state: OfflineMapFabState;
  onPress: () => void;
}

const RING = 46;
const STROKE = 2.2;
const RADIUS = (RING - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function OfflineMapFab({ state, onPress }: OfflineMapFabProps) {
  const progress = Math.max(0, Math.min(100, state.percentage)) / 100;
  return (
    <Pressable
      accessibilityLabel="Offline map"
      onPress={onPress}
      style={styles.wrap}
    >
      {state.showProgressRing && (
        <Svg width={RING} height={RING} style={styles.ring}>
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            stroke="rgba(255,255,255,0.18)"
            strokeWidth={STROKE}
            fill="none"
          />
          <Circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            stroke="#F0B429"
            strokeWidth={STROKE}
            fill="none"
            strokeDasharray={`${CIRCUMFERENCE * progress} ${CIRCUMFERENCE}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
          />
        </Svg>
      )}
      <View style={styles.button}>
        <DownloadTopoIcon color={state.kind === 'cached' ? '#86EFAC' : '#fff'} />
      </View>
      {state.showCachedBadge && <View style={styles.badge} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
  },
  button: {
    width: MAP_HUD_BUTTON,
    height: MAP_HUD_BUTTON,
    borderRadius: MAP_HUD_BUTTON / 2,
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
    borderWidth: 1.5,
    borderColor: '#0b100c',
  },
});
