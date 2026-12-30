import { useEffect, useRef, useState } from 'react';
import { DeviceMotion, Magnetometer } from 'expo-sensors';
import { DeviceOrientation } from '../types';
import { magneticToTrue } from '../geo/declination';
import { applyHeadingOffset } from '../geo/align';
import { fuseUprightOrientation, Vec3 } from '../geo/orientation';
import { createHeadingFilter, createPitchFilter } from '../geo/oneEuro';
import { compassAccuracyFromSample } from './compassAccuracy';

interface UseOrientationOptions {
  declinationDeg: number;
  alignOffsetDeg: number;
  mockHeadingDeg?: number;
  enabled?: boolean;
}

export function useOrientation({
  declinationDeg,
  alignOffsetDeg,
  mockHeadingDeg,
  enabled = true,
}: UseOrientationOptions) {
  const [orientation, setOrientation] = useState<DeviceOrientation>({
    headingDeg: mockHeadingDeg ?? 0,
    pitchDeg: 0,
    magneticHeadingDeg: 0,
    accuracy: mockHeadingDeg != null ? 'medium' : 'unavailable',
  });

  const magRef = useRef<Vec3 | null>(null);
  const magAccuracyRef = useRef<number | undefined>(undefined);
  const headingRef = useRef(mockHeadingDeg ?? 0);
  const pitchRef = useRef(0);
  const headingFilter = useRef(createHeadingFilter());
  const pitchFilter = useRef(createPitchFilter());

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (mockHeadingDeg != null) {
      setOrientation({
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

    headingFilter.current.reset();
    pitchFilter.current.reset();
    magRef.current = null;

    (async () => {
      const motionAvailable = await DeviceMotion.isAvailableAsync();
      const magAvailable = await Magnetometer.isAvailableAsync();
      if (cancelled || !motionAvailable || !magAvailable) {
        return;
      }

      DeviceMotion.setUpdateInterval(50);
      Magnetometer.setUpdateInterval(50);

      magSub = Magnetometer.addListener((data) => {
        magRef.current = { x: data.x, y: data.y, z: data.z };
        magAccuracyRef.current =
          'accuracy' in data ? (data as { accuracy?: number }).accuracy : undefined;
      });

      motionSub = DeviceMotion.addListener((data) => {
        const gravity = data.accelerationIncludingGravity;
        const mag = magRef.current;
        if (!gravity || !mag) {
          return;
        }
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
        headingRef.current = headingFilter.current.filter(
          fused.magneticHeadingDeg,
          now,
        );
        pitchRef.current = pitchFilter.current.filter(fused.pitchDeg, now);

        const trueHeading = magneticToTrue(headingRef.current, declinationDeg);
        const nextHeading = applyHeadingOffset(trueHeading, alignOffsetDeg);
        const nextAccuracy = compassAccuracyFromSample({
          x: mag.x,
          y: mag.y,
          z: mag.z,
          sensorAccuracy: magAccuracyRef.current,
        });
        setOrientation((current) => {
          if (
            Math.abs(current.headingDeg - nextHeading) < 0.08 &&
            Math.abs(current.pitchDeg - pitchRef.current) < 0.08 &&
            current.accuracy === nextAccuracy
          ) {
            return current;
          }
          return {
            magneticHeadingDeg: headingRef.current,
            headingDeg: nextHeading,
            pitchDeg: pitchRef.current,
            accuracy: nextAccuracy,
          };
        });
      });
    })();

    return () => {
      cancelled = true;
      motionSub?.remove();
      magSub?.remove();
    };
  }, [declinationDeg, alignOffsetDeg, enabled]);

  return orientation;
}
