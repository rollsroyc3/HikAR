import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { LaidOutMarker } from '../../ar/declutter';

interface ClusterPillProps {
  layout: LaidOutMarker;
  dimmed?: boolean;
  onPress: (layout: LaidOutMarker) => void;
}

export function ClusterPill({ layout, dimmed = false, onPress }: ClusterPillProps) {
  const count = layout.clusterItems?.length ?? 0;
  return (
    <Pressable
      onPress={() => onPress(layout)}
      style={[
        styles.pill,
        { left: layout.x - 22, top: layout.y - 14, opacity: dimmed ? 0.42 : 1 },
      ]}
    >
      <Text style={styles.text}>{`+${count}`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    minWidth: 44,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  text: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
});
