import React, { useMemo, useRef } from 'react';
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

const BAND_STYLE: Record<string, { fill: string; stroke: string }> = {
  far: { fill: '#2e4236', stroke: 'rgba(240,180,41,0.55)' },
  'mid-far': { fill: '#233429', stroke: 'rgba(196,214,176,0.38)' },
  mid: { fill: '#19271e', stroke: 'rgba(176,196,160,0.32)' },
  'mid-near': { fill: '#121d16', stroke: 'rgba(156,178,142,0.28)' },
  near: { fill: '#0c130e', stroke: 'rgba(240,180,41,0.22)' },
};

export function SyntheticTerrainBackdrop({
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

  const horizonY = horizonLineY(headingDeg, pitchDeg, camera);
  const bands = [...skyline.bands]
    .map((band, index) => ({ band, index }))
    .reverse();

  return (
    <View style={styles.wrap} {...pan.panHandlers}>
      <Svg width={camera.width} height={camera.height}>
        <Defs>
          <LinearGradient id="previewSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0b1115" />
            <Stop offset="0.62" stopColor="#152028" />
            <Stop offset="1" stopColor="#3a3324" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={camera.width} height={camera.height} fill="url(#previewSky)" />
        {bands.map(({ index }) => {
          const points = projectSkylineBand(
            skyline,
            index,
            headingDeg,
            pitchDeg,
            camera,
          );
          const style = BAND_STYLE[skyline.bands[index].id] ?? BAND_STYLE.near;
          return (
            <Path
              key={skyline.bands[index].id}
              d={skylinePolygonPath(points, camera.width, camera.height)}
              fill={style.fill}
              stroke={style.stroke}
              strokeWidth={1.2}
            />
          );
        })}
        <Line
          x1={0}
          y1={horizonY}
          x2={camera.width}
          y2={horizonY}
          stroke="rgba(240,180,41,0.22)"
          strokeWidth={1}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#10140f',
  },
});
