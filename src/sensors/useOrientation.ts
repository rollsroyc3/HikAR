import { useEffect, useRef, useState } from 'react';
import { DeviceMotion, Magnetometer } from 'expo-sensors';
import { DeviceOrientation } from '../types';
import { magneticToTrue } from '../geo/declination';
import { applyHeadingOffset } from '../geo/align';
import { fuseUprightOrientation, Vec3 } from '../geo/orientation';
import { smoothHeading, smoothScalar } from '../geo/smoothing';

interface UseOrientationOptions {
  declinationDeg: number;
  alignOffsetDeg: number;
  mockHeadingDeg?: number;
}

export function useOrientation({
  declinationDeg,
  alignOffsetDeg,
  mockHeadingDeg,
}: UseOrientationOptions) {
  const [orientation, setOrientation] = useState<DeviceOrientation>({
    headingDeg: mockHeadingDeg ?? 0,
    pitchDeg: 0,
    magneticHeadingDeg: 0,
    accuracy: mockHeadingDeg != null ? 'medium' : 'unavailable',
  });

  const magRef = useRef<Vec3 | null>(null);
  const headingRef = useRef(mockHeadingDeg ?? 0);
  const pitchRef = useRef(0);

  useEffect(() => {
    if (mockHeadingDeg != null) {
      setOrientation({
        headingDeg: applyHeadingOffset(mockHeadingDeg, alignOffsetDeg),
        pitchDeg: 0,
        magneticHeadingDeg: mockHeadingDeg,
        accuracy: 'medium',
      });
    }
  }, [mockHeadingDeg, alignOffsetDeg]);

  useEffect(() => {
    let motionSub: { remove: () => void } | null = null;
    let magSub: { remove: () => void } | null = null;
    let cancelled = false;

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
        if (!fused) {
          return;
        }

        headingRef.current = smoothHeading(
          headingRef.current,
          fused.magneticHeadingDeg,
          0.18,
        );
        pitchRef.current = smoothScalar(pitchRef.current, fused.pitchDeg, 0.22);

        const trueHeading = magneticToTrue(headingRef.current, declinationDeg);
        setOrientation({
          magneticHeadingDeg: headingRef.current,
          headingDeg: applyHeadingOffset(trueHeading, alignOffsetDeg),
          pitchDeg: pitchRef.current,
          accuracy: 'high',
        });
      });
    })();

    return () => {
      cancelled = true;
      motionSub?.remove();
      magSub?.remove();
    };
  }, [declinationDeg, alignOffsetDeg]);

  return orientation;
}
