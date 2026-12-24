import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProjectedPoi } from '../../types';
import { CATEGORY_COLORS } from '../../types';

interface EdgeIndicatorProps {
  item: ProjectedPoi;
  onPress: (item: ProjectedPoi) => void;
}

export function EdgeIndicator({ item, onPress }: EdgeIndicatorProps) {
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={[styles.wrap, { left: item.x - 16, top: item.y - 16 }]}
    >
      <View
        style={[
          styles.arrow,
          {
            borderBottomColor: CATEGORY_COLORS[item.poi.category],
            transform: [{ rotate: `${item.edgeAngleDeg}deg` }],
          },
        ]}
      />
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
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 12,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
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
