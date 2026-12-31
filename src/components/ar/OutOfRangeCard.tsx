import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { OUT_OF_RANGE_BODY } from '../../ar/outOfRange';

interface OutOfRangeCardProps {
  title: string;
  mapsCached: boolean;
  onPreview: () => void;
  onExploreMap: () => void;
  onDownloadMaps: () => void;
}

export function OutOfRangeCard({
  title,
  mapsCached,
  onPreview,
  onExploreMap,
  onDownloadMaps,
}: OutOfRangeCardProps) {
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.dim} />
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>{OUT_OF_RANGE_BODY}</Text>
        <Pressable style={styles.primary} onPress={onPreview}>
          <Text style={styles.primaryText}>Try AR Preview</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={onExploreMap}>
          <Text style={styles.secondaryText}>Explore on Map</Text>
        </Pressable>
        {mapsCached ? (
          <Text style={styles.ready}>Offline maps ready</Text>
        ) : (
          <Pressable style={styles.downloadHit} onPress={onDownloadMaps}>
            <Text style={styles.download}>Download offline maps (Topo + Satellite)</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 12,
    elevation: 8,
  },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  card: {
    width: '86%',
    maxWidth: 360,
    backgroundColor: 'rgba(12,16,12,0.92)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  body: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  primary: {
    backgroundColor: '#F0B429',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryText: {
    color: '#1a1404',
    fontWeight: '800',
  },
  secondary: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryText: {
    color: '#fff',
    fontWeight: '700',
  },
  downloadHit: {
    marginTop: 8,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  download: {
    color: 'rgba(255,255,255,0.62)',
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 13,
  },
  ready: {
    color: 'rgba(134,239,172,0.9)',
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 13,
  },
});
