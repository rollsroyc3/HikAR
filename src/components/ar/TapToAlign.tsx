import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { LatLon, PointOfInterest } from '../../types';
import { bearingDegrees, distanceMeters } from '../../geo/haversine';
import { headingDelta } from '../../geo/angles';
import { useOrientation } from '../../sensors/useOrientation';

interface TapToAlignProps {
  user: LatLon;
  headingDeg?: number;
  pois: PointOfInterest[];
  onAlign: (offsetDeg: number) => void;
  onClose: () => void;
}

export function TapToAlign({
  user,
  headingDeg,
  pois,
  onAlign,
  onClose,
}: TapToAlignProps) {
  const liveHeadingDeg = useOrientation().headingDeg;
  const resolvedHeadingDeg = headingDeg ?? liveHeadingDeg;
  const candidates = useMemo(() => {
    return pois
      .filter((poi) => poi.notability >= 3 && poi.category !== 'business')
      .map((poi) => ({
        poi,
        bearing: bearingDegrees(user, poi),
        distance: distanceMeters(user, poi),
      }))
      .filter((item) => Math.abs(headingDelta(resolvedHeadingDeg, item.bearing)) < 35)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 6);
  }, [pois, user, resolvedHeadingDeg]);

  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState<string | null>(
    candidates[0]?.poi.id ?? null,
  );
  const selected = candidates.find((item) => item.poi.id === selectedId);

  return (
    <View style={styles.overlay}>
      <View style={styles.reticle}>
        <View style={styles.reticleRing} />
        <View style={styles.reticleDot} />
      </View>
      <View style={[styles.panel, { paddingBottom: bottomOverlayPadding(insets.bottom, 16) }]}>
        <Text style={styles.title}>Tap to Align</Text>
        <Text style={styles.body}>
          Point the reticle at a visible landmark, pick it below, then lock heading.
        </Text>
        <View style={styles.chips}>
          {candidates.length === 0 ? (
            <Text style={styles.empty}>No notable landmarks in this view. Turn toward a ridge or arch.</Text>
          ) : (
            candidates.map((item) => (
              <Pressable
                key={item.poi.id}
                onPress={() => setSelectedId(item.poi.id)}
                style={[
                  styles.chip,
                  selectedId === item.poi.id && styles.chipActive,
                ]}
              >
                <Text style={styles.chipText}>{item.poi.name}</Text>
              </Pressable>
            ))
          )}
        </View>
        <View style={styles.actions}>
          <Pressable onPress={onClose} style={styles.secondary}>
            <Text style={styles.secondaryText}>Cancel</Text>
          </Pressable>
          <Pressable
            disabled={!selected}
            onPress={() => {
              if (!selected) {
                return;
              }
              onAlign(headingDelta(resolvedHeadingDeg, selected.bearing));
            }}
            style={[styles.primary, !selected && styles.primaryDisabled]}
          >
            <Text style={styles.primaryText}>Align Here</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
    justifyContent: 'flex-end',
  },
  reticle: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticleRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  reticleDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#fff',
  },
  panel: {
    backgroundColor: 'rgba(12,14,12,0.92)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
  },
  title: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    color: 'rgba(255,255,255,0.72)',
    marginTop: 6,
    lineHeight: 20,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  chipText: {
    color: '#fff',
    fontWeight: '600',
  },
  empty: {
    color: 'rgba(255,255,255,0.6)',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  secondary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  secondaryText: {
    color: '#fff',
    fontWeight: '600',
  },
  primary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F0B429',
  },
  primaryDisabled: {
    opacity: 0.4,
  },
  primaryText: {
    color: '#1a1404',
    fontWeight: '800',
  },
});
