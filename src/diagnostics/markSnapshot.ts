import { AppSettings } from '../storage/settings';
import { UserFix } from '../types';
import { getOverlayCounts, getMarkMarkers, MarkMarker } from './overlayProbe';
import { getSensorProbe } from './sensorProbe';
import { getOrientationSnapshot } from '../sensors/orientationStore';

export interface FieldSample {
  gps: {
    latitude: number | null;
    longitude: number | null;
    accuracyMeters: number | null;
    altitudeMeters: number | null;
    speedMps: number | null;
  };
  headingDeg: number;
  compassAccuracy: string;
  magUt: number | null;
  pitchDeg: number;
  rollDeg: number | null;
  screen: string;
  packId: string;
  labels: number;
  edgePills: number;
  clusters: number;
  fps: number;
  droppedFrames: number;
}

export interface MarkSnapshot {
  type: 'mark';
  t: string;
  note: string;
  screenshot: string | null;
  cameraCaptured: boolean;
  sample: FieldSample;
  markers: MarkMarker[];
  filters: {
    hideBehindRidge: boolean;
    maxDistanceMeters: number;
    enabledCategories: string[];
  };
  settings: Pick<
    AppSettings,
    'units' | 'mapMode' | 'developerMode' | 'fieldLogs' | 'packSelection'
  >;
}

export function buildFieldSample(input: {
  fix: UserFix | null;
  screen: string;
  packId: string;
  fps: number;
  droppedFrames: number;
}): FieldSample {
  const orientation = getOrientationSnapshot();
  const sensors = getSensorProbe();
  const counts = getOverlayCounts();
  return {
    gps: {
      latitude: input.fix?.latitude ?? null,
      longitude: input.fix?.longitude ?? null,
      accuracyMeters: input.fix?.accuracyMeters ?? null,
      altitudeMeters: input.fix?.altitudeMeters ?? null,
      speedMps: input.fix?.speedMps ?? null,
    },
    headingDeg: orientation.headingDeg,
    compassAccuracy: orientation.accuracy,
    magUt: sensors.magUt,
    pitchDeg: orientation.pitchDeg,
    rollDeg: sensors.rollDeg,
    screen: input.screen,
    packId: input.packId,
    labels: counts.labels,
    edgePills: counts.edgePills,
    clusters: counts.clusters,
    fps: input.fps,
    droppedFrames: input.droppedFrames,
  };
}

export function buildMarkSnapshot(input: {
  note: string;
  screenshot: string | null;
  cameraCaptured: boolean;
  sample: FieldSample;
  settings: AppSettings;
}): MarkSnapshot {
  return {
    type: 'mark',
    t: new Date().toISOString(),
    note: input.note,
    screenshot: input.screenshot,
    cameraCaptured: input.cameraCaptured,
    sample: input.sample,
    markers: getMarkMarkers(),
    filters: {
      hideBehindRidge: input.settings.hideBehindRidge,
      maxDistanceMeters: input.settings.maxDistanceMeters,
      enabledCategories: [...input.settings.enabledCategories],
    },
    settings: {
      units: input.settings.units,
      mapMode: input.settings.mapMode,
      developerMode: input.settings.developerMode,
      fieldLogs: input.settings.fieldLogs,
      packSelection: input.settings.packSelection,
    },
  };
}
