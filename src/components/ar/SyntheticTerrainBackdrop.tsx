import React, { memo, useMemo, useRef } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Line,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  DemSkyline,
  horizonLineY,
  projectSkylineBand,
  skylinePolygonPath,
} from '../../ar/demSkyline';
import { CameraIntrinsics } from '../../geo/projection';

interface SyntheticTerrainBackdropProps {
  skyline: DemSkyline;
  headingDeg: number;
  pitchDeg: number;
  camera: CameraIntrinsics;
  dragHeadingDeg: number;
  onDragHeadingChange: (headingDeg: number) => void;
}

export const PREVIEW_SKYLINE_PALETTE = {
  skyZenith: '#284660',
  skyMid: '#547b91',
  skyHaze: '#a9b9ae',
  skyHorizon: '#d8c6a3',
  bands: {
    far: { fill: '#5d7b77', stroke: 'rgba(255, 244, 214, 0.45)' },
    'mid-far': { fill: '#46665b', stroke: 'rgba(240, 212, 150, 0.38)' },
    mid: { fill: '#335043', stroke: 'rgba(240, 180, 41, 0.30)' },
    'mid-near': { fill: '#223a2e', stroke: 'rgba(240, 180, 41, 0.24)' },
    near: { fill: '#15261d', stroke: 'rgba(240, 180, 41, 0.35)' },
  },
} as const;

function quantize(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function SyntheticTerrainBackdropInner({
  skyline,
  headingDeg,
  pitchDeg,
  camera,
  dragHeadingDeg,
  onDragHeadingChange,
}: SyntheticTerrainBackdropProps) {
  const dragStart = useRef(0);
  const dragHeadingRef = useRef(dragHeadingDeg);
  dragHeadingRef.current = dragHeadingDeg;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 4,
        onPanResponderGrant: () => {
          dragStart.current = dragHeadingRef.current;
        },
        onPanResponderMove: (_, gesture) => {
          const delta = (-gesture.dx / Math.max(camera.width, 1)) * camera.horizontalFovDeg;
          onDragHeadingChange(dragStart.current + delta);
        },
      }),
    [camera.horizontalFovDeg, camera.width, onDragHeadingChange],
  );

  const stableHeading = quantize(headingDeg, 0.2);
  const stablePitch = quantize(pitchDeg, 0.2);
  const horizonY = horizonLineY(stableHeading, stablePitch, camera);
  const ridgePaths = useMemo(() => {
    return [...skyline.bands]
      .map((band, index) => ({ band, index }))
      .reverse()
      .map(({ band, index }) => {
        const points = projectSkylineBand(
          skyline,
          index,
          stableHeading,
          stablePitch,
          camera,
        );
        const style =
          PREVIEW_SKYLINE_PALETTE.bands[
            band.id as keyof typeof PREVIEW_SKYLINE_PALETTE.bands
          ] ?? PREVIEW_SKYLINE_PALETTE.bands.near;
        return {
          id: band.id,
          d: skylinePolygonPath(points, camera.width, camera.height),
          fill: style.fill,
          stroke: style.stroke,
        };
      });
  }, [skyline, stableHeading, stablePitch, camera]);

  return (
    <View style={styles.wrap} {...pan.panHandlers}>
      <Svg width={camera.width} height={camera.height}>
        <Defs>
          <LinearGradient id="previewSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={PREVIEW_SKYLINE_PALETTE.skyZenith} />
            <Stop offset="0.48" stopColor={PREVIEW_SKYLINE_PALETTE.skyMid} />
            <Stop offset="0.78" stopColor={PREVIEW_SKYLINE_PALETTE.skyHaze} />
            <Stop offset="1" stopColor={PREVIEW_SKYLINE_PALETTE.skyHorizon} />
          </LinearGradient>
        </Defs>
        <Rect
          x={0}
          y={0}
          width={camera.width}
          height={camera.height}
          fill="url(#previewSky)"
        />
        {ridgePaths.map((band) => (
          <Path
            key={band.id}
            d={band.d}
            fill={band.fill}
            fillOpacity={1}
            stroke={band.stroke}
            strokeWidth={1.2}
          />
        ))}
        <Line
          x1={0}
          y1={horizonY}
          x2={camera.width}
          y2={horizonY}
          stroke="rgba(255,244,214,0.35)"
          strokeWidth={1}
        />
      </Svg>
    </View>
  );
}

export const SyntheticTerrainBackdrop = memo(SyntheticTerrainBackdropInner);

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#284660',
  },
});
