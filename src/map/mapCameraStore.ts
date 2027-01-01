export interface MapCameraSnapshot {
  center: [number, number];
  zoom: number;
  bearing: number;
}

const cameras = new Map<string, MapCameraSnapshot>();

export function rememberMapCamera(packId: string, snapshot: MapCameraSnapshot): void {
  cameras.set(packId, snapshot);
}

export function recalledMapCamera(packId: string): MapCameraSnapshot | null {
  return cameras.get(packId) ?? null;
}

export function clearMapCamera(packId?: string): void {
  if (packId) {
    cameras.delete(packId);
    return;
  }
  cameras.clear();
}
