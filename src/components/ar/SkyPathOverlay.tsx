import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { CameraIntrinsics, projectToScreen } from '../../geo/projection';
import {
  daySkyEvents,
  formatLocalTime,
  moonPosition,
  sampleSkyPath,
  sunPosition,
} from '../../geo/astro';
import {
  dashedSkySegments,
  layoutHorizonLabel,
  projectSkySamples,
  SKY_PATH_STROKE_WIDTH,
  skyBodyVisibleInView,
  splitSkyPathSegments,
} from '../../ar/skyPathRender';

interface SkyPathOverlayProps {
  latitude: number;
  longitude: number;
  at: Date;
  headingDeg: number;
  pitchDeg: number;
  camera: CameraIntrinsics;
}

function SkyBodyIcon({
  kind,
  x,
  y,
}: {
  kind: 'sun' | 'moon';
  x: number;
  y: number;
}) {
  const size = 36;
  return (
    <View
      pointerEvents="none"
      style={[styles.bodyIcon, { left: x - size / 2, top: y - size / 2, width: size, height: size }]}
    >
      <Svg width={size} height={size}>
        {kind === 'sun' ? (
          <>
            <Circle cx={18} cy={18} r={16} fill="rgba(240,180,41,0.22)" />
            <Circle cx={18} cy={18} r={8} fill="#F0B429" />
          </>
        ) : (
          <Path
            d="M20 9 a 9 9 0 1 0 0 18 a 7 7 0 1 1 0 -18"
            fill="rgba(255,255,255,0.9)"
          />
        )}
      </Svg>
    </View>
  );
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

  const sunDashes = useMemo(
    () =>
      splitSkyPathSegments(
        projectSkySamples(sunPath, headingDeg, pitchDeg, camera),
        camera.width,
        camera.height,
      ).flatMap((segment) => dashedSkySegments(segment)),
    [sunPath, headingDeg, pitchDeg, camera],
  );
  const moonDashes = useMemo(
    () =>
      splitSkyPathSegments(
        projectSkySamples(moonPath, headingDeg, pitchDeg, camera),
        camera.width,
        camera.height,
      ).flatMap((segment) => dashedSkySegments(segment)),
    [moonPath, headingDeg, pitchDeg, camera],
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

  const showSun = skyBodyVisibleInView(
    sun.elevationDeg,
    sunScreen.x,
    sunScreen.y,
    camera.width,
    camera.height,
  );
  const showMoon = skyBodyVisibleInView(
    moon.elevationDeg,
    moonScreen.x,
    moonScreen.y,
    camera.width,
    camera.height,
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={camera.width} height={camera.height}>
        {sunDashes.map((dash, index) => (
          <Line
            key={`sun-${index}`}
            x1={dash.x1}
            y1={dash.y1}
            x2={dash.x2}
            y2={dash.y2}
            stroke="#F0B429"
            strokeWidth={SKY_PATH_STROKE_WIDTH}
            strokeLinecap="round"
            opacity={0.88}
          />
        ))}
        {moonDashes.map((dash, index) => (
          <Line
            key={`moon-${index}`}
            x1={dash.x1}
            y1={dash.y1}
            x2={dash.x2}
            y2={dash.y2}
            stroke="rgba(255,255,255,0.62)"
            strokeWidth={SKY_PATH_STROKE_WIDTH}
            strokeLinecap="round"
          />
        ))}
      </Svg>
      {showSun && <SkyBodyIcon kind="sun" x={sunScreen.x} y={sunScreen.y} />}
      {showMoon && <SkyBodyIcon kind="moon" x={moonScreen.x} y={moonScreen.y} />}
      {markers.map((marker) => {
        const screen = projectToScreen(
          marker.position.azimuthDeg,
          0,
          headingDeg,
          pitchDeg,
          camera,
        );
        const layout = layoutHorizonLabel({
          label: marker.label,
          x: screen.x,
          y: screen.y,
          screenWidth: camera.width,
          screenHeight: camera.height,
        });
        if (!layout.visible) {
          return null;
        }
        return (
          <View
            key={marker.key}
            style={[
              styles.horizon,
              {
                left: layout.left,
                top: layout.top,
                width: layout.width,
                opacity: layout.opacity,
              },
            ]}
          >
            <Text style={styles.horizonText} numberOfLines={1}>
              {marker.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bodyIcon: {
    position: 'absolute',
  },
  horizon: {
    position: 'absolute',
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
