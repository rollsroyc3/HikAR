import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface StatusPillProps {
  accuracyMeters?: number;
  packName: string;
  gpsError?: string | null;
}

export function StatusPill({ accuracyMeters, packName, gpsError }: StatusPillProps) {
  const gps =
    gpsError != null
      ? 'GPS lost'
      : accuracyMeters == null
        ? 'GPS…'
        : accuracyMeters <= 12
          ? 'GPS good'
          : accuracyMeters <= 30
            ? 'GPS fair'
            : 'GPS weak';

  return (
    <View style={styles.pill}>
      <View style={[styles.dot, gpsError ? styles.dotBad : styles.dotGood]} />
      <Text style={styles.text}>
        Offline · {packName} · {gps}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(8,10,8,0.42)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotGood: {
    backgroundColor: '#86EFAC',
  },
  dotBad: {
    backgroundColor: '#FCA5A5',
  },
  text: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 11,
    fontWeight: '600',
  },
});
