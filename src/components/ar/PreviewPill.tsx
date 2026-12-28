import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PreviewSpot } from '../../ar/previewSpots';

interface PreviewPillProps {
  spot: PreviewSpot;
  onExit: () => void;
}

export function PreviewPill({ spot, onExit }: PreviewPillProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Previewing: {spot.name}</Text>
      <Text style={styles.dot}>·</Text>
      <Pressable onPress={onExit}>
        <Text style={styles.exit}>Exit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(10,12,10,0.82)',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#F0B429',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  label: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
  dot: {
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '700',
    fontSize: 12,
  },
  exit: {
    color: '#F0B429',
    fontWeight: '800',
    fontSize: 12,
  },
});
