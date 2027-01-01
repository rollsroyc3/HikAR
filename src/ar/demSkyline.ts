import { normalizeHeading } from '../geo/angles';
import { lookupElevation } from '../geo/dem';
import { destinationPoint } from '../geo/haversine';
import { pitchDegrees } from '../geo/pitch';
import { CameraIntrinsics, projectToScreen } from '../geo/projection';
import { ElevationGrid } from '../types';
import { PreviewSpot } from './previewSpots';

export const SKYLINE_AZIMUTH_STEP_DEG = 1;
export const SKYLINE_SAMPLE_COUNT = 360;
export const SKYLINE_RAY_STEP_METERS = 45;

export interface SkylineBandSpec {
  id: 'near' | 'mid-near' | 'mid' | 'mid-far' | 'far';
  minMeters: number;
  maxMeters: number;
}

export const SKYLINE_BANDS: SkylineBandSpec[] = [
  { id: 'near', minMeters: 150, maxMeters: 700 },
  { id: 'mid-near', minMeters: 700, maxMeters: 1800 },
  { id: 'mid', minMeters: 1800, maxMeters: 4500 },
  { id: 'mid-far', minMeters: 4500, maxMeters: 10000 },
  { id: 'far', minMeters: 10000, maxMeters: 25000 },
];

export interface SkylineBandSamples {
  id: SkylineBandSpec['id'];
  minMeters: number;
  maxMeters: number;
  pitchDeg: number[];
}

export interface DemSkyline {
  key: string;
  observer: { latitude: number; longitude: number; elevationM: number };
  azimuthStepDeg: number;
  bands: SkylineBandSamples[];
}

export interface ProjectedSkylinePoint {
  azimuthDeg: number;
  pitchDeg: number;
  x: number;
  y: number;
}

const skylineCache = new Map<string, DemSkyline>();

export function demSkylineCacheKey(
  grid: ElevationGrid,
  spot: Pick<PreviewSpot, 'id' | 'latitude' | 'longitude' | 'elevationMeters'>,
): string {
  return [
    grid.id,
    spot.id,
    spot.latitude.toFixed(5),
    spot.longitude.toFixed(5),
    spot.elevationMeters.toFixed(1),
  ].join(':');
}

function maxPitchAlongBand(
  grid: ElevationGrid,
  observer: { latitude: number; longitude: number },
  eyeElevationM: number,
  azimuthDeg: number,
  minMeters: number,
  maxMeters: number,
): number {
  let maxPitch = -18;
  for (
    let distance = minMeters;
    distance <= maxMeters;
    distance += SKYLINE_RAY_STEP_METERS
  ) {
    const point = destinationPoint(observer, distance, azimuthDeg);
    const terrain = lookupElevation(grid, point);
    if (terrain == null) {
      continue;
    }
    maxPitch = Math.max(maxPitch, pitchDegrees(eyeElevationM, terrain, distance));
  }
  return maxPitch;
}

export function buildDemSkyline(
  grid: ElevationGrid,
  spot: Pick<PreviewSpot, 'id' | 'latitude' | 'longitude' | 'elevationMeters'>,
): DemSkyline {
  const observer = {
    latitude: spot.latitude,
    longitude: spot.longitude,
    elevationM: spot.elevationMeters,
  };
  const bands = SKYLINE_BANDS.map((band) => {
    const pitchDeg: number[] = [];
    for (let i = 0; i < SKYLINE_SAMPLE_COUNT; i++) {
      const azimuthDeg = i * SKYLINE_AZIMUTH_STEP_DEG;
      pitchDeg.push(
        maxPitchAlongBand(
          grid,
          observer,
          observer.elevationM,
          azimuthDeg,
          band.minMeters,
          band.maxMeters,
        ),
      );
    }
    return {
      id: band.id,
      minMeters: band.minMeters,
      maxMeters: band.maxMeters,
      pitchDeg,
    };
  });

  return {
    key: demSkylineCacheKey(grid, spot),
    observer,
    azimuthStepDeg: SKYLINE_AZIMUTH_STEP_DEG,
    bands,
  };
}

export function getDemSkyline(
  grid: ElevationGrid,
  spot: Pick<PreviewSpot, 'id' | 'latitude' | 'longitude' | 'elevationMeters'>,
): DemSkyline {
  const key = demSkylineCacheKey(grid, spot);
  const cached = skylineCache.get(key);
  if (cached) {
    return cached;
  }
  const built = buildDemSkyline(grid, spot);
  skylineCache.set(key, built);
  return built;
}

export function clearDemSkylineCache(): void {
  skylineCache.clear();
}

function samplePitchTable(pitchDeg: number[], azimuthDeg: number, stepDeg: number): number {
  const wrapped = normalizeHeading(azimuthDeg);
  const exact = wrapped / stepDeg;
  const i0 = Math.floor(exact) % pitchDeg.length;
  const i1 = (i0 + 1) % pitchDeg.length;
  const t = exact - Math.floor(exact);
  return pitchDeg[i0] * (1 - t) + pitchDeg[i1] * t;
}

export function sampleSkylineBand(
  skyline: DemSkyline,
  bandIndex: number,
  azimuthDeg: number,
): number {
  return samplePitchTable(
    skyline.bands[bandIndex].pitchDeg,
    azimuthDeg,
    skyline.azimuthStepDeg,
  );
}

export function sampleSkylineRidge(skyline: DemSkyline, azimuthDeg: number): number {
  return skyline.bands.reduce(
    (maxPitch, band) =>
      Math.max(maxPitch, samplePitchTable(band.pitchDeg, azimuthDeg, skyline.azimuthStepDeg)),
    -90,
  );
}

export function projectSkylineBand(
  skyline: DemSkyline,
  bandIndex: number,
  headingDeg: number,
  pitchDeg: number,
  camera: CameraIntrinsics,
  marginDeg = 2,
): ProjectedSkylinePoint[] {
  const halfFov = camera.horizontalFovDeg / 2 + marginDeg;
  const points: ProjectedSkylinePoint[] = [];
  for (let delta = -halfFov; delta <= halfFov; delta += skyline.azimuthStepDeg) {
    const azimuthDeg = normalizeHeading(headingDeg + delta);
    const samplePitch = sampleSkylineBand(skyline, bandIndex, azimuthDeg);
    const screen = projectToScreen(
      azimuthDeg,
      samplePitch,
      headingDeg,
      pitchDeg,
      camera,
    );
    points.push({
      azimuthDeg,
      pitchDeg: samplePitch,
      x: screen.x,
      y: screen.y,
    });
  }
  return points;
}

export function skylinePolygonPath(
  points: ProjectedSkylinePoint[],
  width: number,
  height: number,
): string {
  if (points.length === 0) {
    return '';
  }
  const ridge = points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  const first = points[0];
  return `M ${ridge} L ${last.x.toFixed(1)},${height} L ${first.x.toFixed(1)},${height} Z`;
}

export function horizonLineY(
  headingDeg: number,
  pitchDeg: number,
  camera: CameraIntrinsics,
): number {
  return projectToScreen(headingDeg, 0, headingDeg, pitchDeg, camera).y;
}
