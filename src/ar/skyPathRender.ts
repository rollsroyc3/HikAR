import { CameraIntrinsics, projectToScreen } from '../geo/projection';
import { EDGE_INDICATOR_INSET, EDGE_INDICATOR_WIDTH } from './edgeIndicators';

export const SKY_PATH_STROKE_WIDTH = 1.6;
export const SKY_PATH_DASH_PX = 5;
export const SKY_PATH_GAP_PX = 6;
export const SKY_BODY_HORIZON_DEG = -0.9;
export const HORIZON_LABEL_EDGE_GAP = 8;

export interface SkyScreenPoint {
  x: number;
  y: number;
}

export interface SkyDashSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface HorizonLabelLayout {
  left: number;
  top: number;
  width: number;
  opacity: number;
  visible: boolean;
}

export function skyBodyVisibleInView(
  elevationDeg: number,
  x: number,
  y: number,
  width: number,
  height: number,
  pad = 18,
): boolean {
  if (!(elevationDeg > SKY_BODY_HORIZON_DEG)) {
    return false;
  }
  return x >= -pad && x <= width + pad && y >= -pad && y <= height + pad;
}

export function projectSkySamples(
  samples: Array<{ azimuthDeg: number; elevationDeg: number }>,
  headingDeg: number,
  pitchDeg: number,
  camera: CameraIntrinsics,
  minElevationDeg = -2,
): SkyScreenPoint[] {
  return samples
    .filter((sample) => sample.elevationDeg > minElevationDeg)
    .map((sample) => {
      const projected = projectToScreen(
        sample.azimuthDeg,
        sample.elevationDeg,
        headingDeg,
        pitchDeg,
        camera,
      );
      return { x: projected.x, y: projected.y };
    })
    .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
}

function nearViewport(
  point: SkyScreenPoint,
  width: number,
  height: number,
  pad: number,
): boolean {
  return (
    point.x >= -pad &&
    point.x <= width + pad &&
    point.y >= -pad &&
    point.y <= height + pad
  );
}

export function splitSkyPathSegments(
  points: SkyScreenPoint[],
  width: number,
  height: number,
  pad = 48,
): SkyScreenPoint[][] {
  const segments: SkyScreenPoint[][] = [];
  let current: SkyScreenPoint[] = [];
  for (const point of points) {
    if (!nearViewport(point, width, height, pad)) {
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [];
      continue;
    }
    current.push(point);
  }
  if (current.length >= 2) {
    segments.push(current);
  }
  return segments;
}

export function dashedSkySegments(
  points: SkyScreenPoint[],
  dashPx = SKY_PATH_DASH_PX,
  gapPx = SKY_PATH_GAP_PX,
): SkyDashSegment[] {
  const dashes: SkyDashSegment[] = [];
  if (points.length < 2 || dashPx <= 0) {
    return dashes;
  }

  let drawing = true;
  let remaining = dashPx;
  let cursor = { ...points[0] };

  for (let i = 1; i < points.length; i++) {
    const target = points[i];
    let dx = target.x - cursor.x;
    let dy = target.y - cursor.y;
    let dist = Math.hypot(dx, dy);
    while (dist > 0.05) {
      const step = Math.min(remaining, dist);
      const ux = dx / dist;
      const uy = dy / dist;
      const next = { x: cursor.x + ux * step, y: cursor.y + uy * step };
      if (drawing) {
        dashes.push({ x1: cursor.x, y1: cursor.y, x2: next.x, y2: next.y });
      }
      cursor = next;
      remaining -= step;
      dx = target.x - cursor.x;
      dy = target.y - cursor.y;
      dist = Math.hypot(dx, dy);
      if (remaining <= 0.05) {
        drawing = !drawing;
        remaining = drawing ? dashPx : gapPx;
      }
    }
    cursor = { ...target };
  }

  return dashes;
}

export function horizonLabelWidth(label: string): number {
  return Math.ceil(label.length * 6.4) + 16;
}

export function layoutHorizonLabel(options: {
  label: string;
  x: number;
  y: number;
  screenWidth: number;
  screenHeight: number;
}): HorizonLabelLayout {
  const width = horizonLabelWidth(options.label);
  const minLeft = 10;
  const maxLeft = options.screenWidth - width - 10;
  const top = Math.max(8, Math.min(options.screenHeight - 28, options.y - 10));
  const onScreenY = options.y >= 0 && options.y <= options.screenHeight;
  const onScreenX = options.x >= 0 && options.x <= options.screenWidth;
  const leftPillRight = EDGE_INDICATOR_INSET + EDGE_INDICATOR_WIDTH;
  const rightPillLeft = options.screenWidth - EDGE_INDICATOR_INSET - EDGE_INDICATOR_WIDTH;

  if (!onScreenX || !onScreenY || maxLeft < minLeft) {
    return { left: minLeft, top, width, opacity: 0, visible: false };
  }

  let left = Math.max(minLeft, Math.min(maxLeft, options.x - width / 2));
  const overlapsLeft = left < leftPillRight + HORIZON_LABEL_EDGE_GAP;
  const overlapsRight = left + width > rightPillLeft - HORIZON_LABEL_EDGE_GAP;
  if (overlapsLeft) {
    left = Math.min(maxLeft, leftPillRight + HORIZON_LABEL_EDGE_GAP);
  }
  if (overlapsRight) {
    left = Math.max(minLeft, rightPillLeft - HORIZON_LABEL_EDGE_GAP - width);
  }

  const stillOverlaps =
    left < leftPillRight + HORIZON_LABEL_EDGE_GAP ||
    left + width > rightPillLeft - HORIZON_LABEL_EDGE_GAP;
  const nearEdge =
    options.x < EDGE_INDICATOR_INSET + 18 ||
    options.x > options.screenWidth - EDGE_INDICATOR_INSET - 18;
  if (stillOverlaps || nearEdge) {
    return { left, top, width, opacity: 0, visible: false };
  }

  const edgeDistance = Math.min(options.x, options.screenWidth - options.x);
  const fadeStart = leftPillRight + 16;
  const opacity =
    edgeDistance >= fadeStart
      ? 1
      : Math.max(0.2, (edgeDistance - 18) / Math.max(1, fadeStart - 18));

  return {
    left,
    top,
    width,
    opacity,
    visible: true,
  };
}
