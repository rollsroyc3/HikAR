import { DeviceOrientation } from '../types';

type Listener = () => void;

const listeners = new Set<Listener>();

let snapshot: DeviceOrientation = {
  headingDeg: 0,
  pitchDeg: 0,
  magneticHeadingDeg: 0,
  accuracy: 'unavailable',
};

export function getOrientationSnapshot(): DeviceOrientation {
  return snapshot;
}

export function subscribeOrientation(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishOrientation(next: DeviceOrientation): void {
  if (
    Math.abs(snapshot.headingDeg - next.headingDeg) < 0.08 &&
    Math.abs(snapshot.pitchDeg - next.pitchDeg) < 0.08 &&
    Math.abs(snapshot.magneticHeadingDeg - next.magneticHeadingDeg) < 0.08 &&
    snapshot.accuracy === next.accuracy
  ) {
    return;
  }
  snapshot = next;
  listeners.forEach((listener) => listener());
}

export function resetOrientationSnapshot(
  next: DeviceOrientation = {
    headingDeg: 0,
    pitchDeg: 0,
    magneticHeadingDeg: 0,
    accuracy: 'unavailable',
  },
): void {
  snapshot = next;
}
