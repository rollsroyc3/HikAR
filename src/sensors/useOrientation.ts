import { useEffect, useSyncExternalStore } from 'react';
import { DeviceMotion, Magnetometer } from 'expo-sensors';
import { magneticToTrue } from '../geo/declination';
import { applyHeadingOffset } from '../geo/align';
import { fuseUprightOrientation, Vec3 } from '../geo/orientation';
import { createHeadingFilter, createPitchFilter } from '../geo/oneEuro';
import { compassAccuracyFromSample } from './compassAccuracy';
import { updateSensorProbe } from '../diagnostics/sensorProbe';
import {
  getOrientationSnapshot,
  publishOrientation,
  subscribeOrientation,
} from './orientationStore';

interface UseOrientationEngineOptions {
  declinationDeg: number;
  alignOffsetDeg: number;
  mockHeadingDeg?: number;
  enabled?: boolean;
}

function fusedPitchHint(gravity: { x: number; y: number; z: number }): number {
  return (Math.atan2(-gravity.z, Math.hypot(gravity.x, gravity.y)) * 180) / Math.PI;
}

export function useOrientation() {
  return useSyncExternalStore(
    subscribeOrientation,
    getOrientationSnapshot,
    getOrientationSnapshot,
  );
}

export function useOrientationEngine({
  declinationDeg,
  alignOffsetDeg,
  mockHeadingDeg,
  enabled = true,
}: UseOrientationEngineOptions) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (mockHeadingDeg != null) {
      publishOrientation({
        headingDeg: applyHeadingOffset(mockHeadingDeg, alignOffsetDeg),
        pitchDeg: 0,
        magneticHeadingDeg: mockHeadingDeg,
        accuracy: 'medium',
      });
    }
  }, [enabled, mockHeadingDeg, alignOffsetDeg]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let motionSub: { remove: () => void } | null = null;
    let magSub: { remove: () => void } | null = null;
    let cancelled = false;
    const headingFilter = createHeadingFilter();
    const pitchFilter = createPitchFilter();
    let magSample: Vec3 | null = null;
    let magAccuracy: number | undefined;
    let headingDeg = mockHeadingDeg ?? 0;
    let pitchDeg = 0;

    headingFilter.reset();
    pitchFilter.reset();

    (async () => {
      const motionAvailable = await DeviceMotion.isAvailableAsync();
      const magAvailable = await Magnetometer.isAvailableAsync();
      if (cancelled || !motionAvailable || !magAvailable) {
        return;
      }

      DeviceMotion.setUpdateInterval(50);
      Magnetometer.setUpdateInterval(50);

      magSub = Magnetometer.addListener((data) => {
        magSample = { x: data.x, y: data.y, z: data.z };
        magAccuracy =
          'accuracy' in data ? (data as { accuracy?: number }).accuracy : undefined;
      });

      motionSub = DeviceMotion.addListener((data) => {
        const gravity = data.accelerationIncludingGravity;
        const mag = magSample;
        if (!gravity || !mag) {
          return;
        }
        updateSensorProbe({
          magUt: Math.hypot(mag.x, mag.y, mag.z),
          rollDeg: (Math.atan2(gravity.x, gravity.y) * 180) / Math.PI,
          pitchDeg: fusedPitchHint(gravity),
        });
        const fused = fuseUprightOrientation(
          { x: gravity.x, y: gravity.y, z: gravity.z },
          mag,
        );
        if (
          !fused ||
          !Number.isFinite(fused.magneticHeadingDeg) ||
          !Number.isFinite(fused.pitchDeg)
        ) {
          return;
        }

        const now = Date.now();
        headingDeg = headingFilter.filter(fused.magneticHeadingDeg, now);
        pitchDeg = pitchFilter.filter(fused.pitchDeg, now);

        const trueHeading = magneticToTrue(headingDeg, declinationDeg);
        publishOrientation({
          magneticHeadingDeg: headingDeg,
          headingDeg: applyHeadingOffset(trueHeading, alignOffsetDeg),
          pitchDeg,
          accuracy: compassAccuracyFromSample({
            x: mag.x,
            y: mag.y,
            z: mag.z,
            sensorAccuracy: magAccuracy,
          }),
        });
      });
    })();

    return () => {
      cancelled = true;
      motionSub?.remove();
      magSub?.remove();
    };
  }, [declinationDeg, alignOffsetDeg, enabled, mockHeadingDeg]);
}
