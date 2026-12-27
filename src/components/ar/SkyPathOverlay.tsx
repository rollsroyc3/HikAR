import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { CameraIntrinsics, projectToScreen } from '../../geo/projection';
import {
  daySkyEvents,
  formatLocalTime,
  moonPosition,
  sampleSkyPath,
  sunPosition,
} from '../../geo/astro';

interface SkyPathOverlayProps {
  latitude: number;
  longitude: number;
  at: Date;
  headingDeg: number;
  pitchDeg: number;
  camera: CameraIntrinsics;
}

function pathPoints(
  samples: Array<{ azimuthDeg: number; elevationDeg: number }>,
  headingDeg: number,
  pitchDeg: number,
  camera: CameraIntrinsics,
): string {
  return samples
    .filter((sample) => sample.elevationDeg > -2)
    .map((sample) => {
      const projected = projectToScreen(
        sample.azimuthDeg,
        sample.elevationDeg,
        headingDeg,
        pitchDeg,
        camera,
      );
      return `${projected.x},${projected.y}`;
    })
    .join(' ');
}

export function SkyPathOverlay({
  latitude,
  longitude,
  at,
  headingDeg,
  pitchDeg,
  camera,
}: SkyPathOverlayProps) {
  const sun = sunPosition(latitude, longitude, at);
  const moon = moonPosition(latitude, longitude, at);
  const events = useMemo(
    () => daySkyEvents(latitude, longitude, at),
    [latitude, longitude, at],
  );
  const sunPath = useMemo(
    () => sampleSkyPath('sun', latitude, longitude, at),
    [latitude, longitude, at],
  );
  const moonPath = useMemo(
    () => sampleSkyPath('moon', latitude, longitude, at),
    [latitude, longitude, at],
  );

  const sunScreen = projectToScreen(
    sun.azimuthDeg,
    sun.elevationDeg,
    headingDeg,
    pitchDeg,
    camera,
  );
  const moonScreen = projectToScreen(
    moon.azimuthDeg,
    moon.elevationDeg,
    headingDeg,
    pitchDeg,
    camera,
  );

  const markers = [
    events.sunrise
      ? {
          key: 'sunrise',
          label: `Sunrise ${formatLocalTime(events.sunrise)}`,
          position: sunPosition(latitude, longitude, events.sunrise),
        }
      : null,
    events.sunset
      ? {
          key: 'sunset',
          label: `Sunset ${formatLocalTime(events.sunset)}`,
          position: sunPosition(latitude, longitude, events.sunset),
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item != null);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={camera.width} height={camera.height}>
        <Polyline
          points={pathPoints(sunPath, headingDeg, pitchDeg, camera)}
          fill="none"
          stroke="#F0B429"
          strokeWidth={2}
          strokeDasharray="6 6"
          opacity={0.85}
        />
        <Polyline
          points={pathPoints(moonPath, headingDeg, pitchDeg, camera)}
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={1.6}
          strokeDasharray="5 7"
        />
        {sun.elevationDeg > -2 && sunScreen.onScreen && (
          <>
            <Circle cx={sunScreen.x} cy={sunScreen.y} r={16} fill="rgba(240,180,41,0.22)" />
            <Circle cx={sunScreen.x} cy={sunScreen.y} r={8} fill="#F0B429" />
          </>
        )}
        {moon.elevationDeg > -2 && moonScreen.onScreen && (
          <Path
            d={`M ${moonScreen.x + 2} ${moonScreen.y - 9}
                a 9 9 0 1 0 0 18
                a 7 7 0 1 1 0 -18`}
            fill="rgba(255,255,255,0.88)"
          />
        )}
      </Svg>
      {markers.map((marker) => {
        const screen = projectToScreen(
          marker.position.azimuthDeg,
          0,
          headingDeg,
          pitchDeg,
          camera,
        );
        if (!screen.onScreen) {
          return null;
        }
        return (
          <View
            key={marker.key}
            style={[styles.horizon, { left: screen.x - 46, top: screen.y - 10 }]}
          >
            <Text style={styles.horizonText}>{marker.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  horizon: {
    position: 'absolute',
    width: 92,
    alignItems: 'center',
  },
  horizonText: {
    color: '#F0B429',
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: 'rgba(8,10,8,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
