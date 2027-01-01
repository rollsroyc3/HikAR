import React, { memo } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { useAnimatedBottomSheet } from '../../gestures/useAnimatedBottomSheet';
import { SHEET_BACKDROP_OPACITY } from '../../gestures/sheetMotion';
import { estimateOfflineTopo } from '../../map/offlineBounds';
import {
  formatOfflineUpdatedAt,
  offlineMapSizeLabel,
  offlineMapStatusLabel,
} from '../../map/offlineMapUi';
import { OfflineCacheRecord } from '../../services/offlineMaps';
import { ParkPack } from '../../types';

interface OfflineMapSheetProps {
  visible: boolean;
  pack: ParkPack;
  record: OfflineCacheRecord | undefined;
  onClose: () => void;
  onDownload: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

function OfflineMapSheetInner({
  visible,
  pack,
  record,
  onClose,
  onDownload,
  onCancel,
  onDelete,
}: OfflineMapSheetProps) {
  const insets = useSafeAreaInsets();
  const sheet = useAnimatedBottomSheet({ visible, onClose });
  const estimate = estimateOfflineTopo(pack);
  const phase = record?.phase ?? 'missing';
  const updated = formatOfflineUpdatedAt(record?.updatedAt);

  if (!sheet.mounted) {
    return null;
  }

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.backdrop,
          {
            opacity: sheet.backdropOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [0, SHEET_BACKDROP_OPACITY],
            }),
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={sheet.requestClose} />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            paddingBottom: bottomOverlayPadding(insets.bottom, 16),
            transform: [{ translateY: sheet.translateY }],
          },
        ]}
      >
        <View {...sheet.panHandlers} collapsable={false}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>Offline Map</Text>
            <Pressable onPress={sheet.requestClose}>
              <Text style={styles.close}>Done</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.packName}>{pack.manifest.name}</Text>
        <Text style={[styles.status, phase === 'error' && styles.errorStatus]}>
          {offlineMapStatusLabel(record)}
        </Text>
        <Text style={styles.meta}>
          {estimate.tileCount} tiles · Topo + Satellite ·{' '}
          {offlineMapSizeLabel(record, estimate.estimatedBytes)}
        </Text>
        {phase === 'ready' && updated && (
          <Text style={styles.meta}>Last updated {updated}</Text>
        )}
        <Text style={styles.note}>
          Landmarks and elevation are already bundled offline. This download caches USGS Topo
          and Satellite tiles for the active pack.
        </Text>
        {phase === 'downloading' ? (
          <View>
            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${record?.percentage ?? 0}%` }]}
              />
            </View>
            <Pressable style={styles.secondary} onPress={onCancel}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
          </View>
        ) : phase === 'ready' ? (
          <Pressable style={styles.secondary} onPress={onDelete}>
            <Text style={styles.dangerText}>Delete cached tiles</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.primary} onPress={onDownload}>
            <Text style={styles.primaryText}>
              {phase === 'error' ? 'Retry offline map' : 'Download offline map'}
            </Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

export const OfflineMapSheet = memo(OfflineMapSheetInner);

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    zIndex: 40,
    elevation: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  sheet: {
    backgroundColor: 'rgba(16, 20, 15, 0.96)',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  close: {
    color: '#F0B429',
    fontWeight: '700',
  },
  packName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  status: {
    color: '#F0B429',
    fontWeight: '700',
    marginBottom: 4,
  },
  errorStatus: {
    color: '#FCA5A5',
  },
  meta: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    marginBottom: 2,
  },
  note: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
    marginBottom: 14,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: 6,
    backgroundColor: '#F0B429',
  },
  primary: {
    backgroundColor: '#F0B429',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: {
    color: '#1a1404',
    fontWeight: '800',
  },
  secondary: {
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  secondaryText: {
    color: '#fff',
    fontWeight: '700',
  },
  dangerText: {
    color: '#FCA5A5',
    fontWeight: '700',
  },
});
