import { BoundingBox, LatLon, ParkPack, PointOfInterest } from '../types';
import rrgManifest from './rrg/manifest.json';
import rrgPois from './rrg/pois.json';
import rrgDem from './rrg/dem.json';
import rrgMap from './rrg/map.json';
import auroraManifest from './aurora/manifest.json';
import auroraPois from './aurora/pois.json';
import auroraDem from './aurora/dem.json';
import auroraMap from './aurora/map.json';

export const DEFAULT_PACK_ID = 'red-river-gorge';
export const AURORA_PACK_ID = 'aurora-in-test';

const BUNDLED_PACKS: Record<string, ParkPack> = {
  'red-river-gorge': {
    manifest: rrgManifest as ParkPack['manifest'],
    pois: rrgPois as PointOfInterest[],
    dem: rrgDem as ParkPack['dem'],
    map: rrgMap as ParkPack['map'],
  },
  'aurora-in-test': {
    manifest: auroraManifest as ParkPack['manifest'],
    pois: auroraPois as PointOfInterest[],
    dem: auroraDem as ParkPack['dem'],
    map: auroraMap as ParkPack['map'],
  },
};

export interface PackSelectionOptions {
  includeDevPacks?: boolean;
  manualPackId?: string | null;
}

export function isInsideBoundingBox(box: BoundingBox, point: LatLon): boolean {
  return (
    point.longitude >= box.west &&
    point.longitude <= box.east &&
    point.latitude >= box.south &&
    point.latitude <= box.north
  );
}

export class PackManager {
  private packs = new Map<string, ParkPack>();
  private activeId: string = DEFAULT_PACK_ID;
  private includeDevPacks = false;

  constructor(initialPacks: ParkPack[] = Object.values(BUNDLED_PACKS)) {
    initialPacks.forEach((pack) => this.register(pack));
  }

  register(pack: ParkPack): void {
    validatePack(pack);
    this.packs.set(pack.manifest.id, pack);
  }

  setIncludeDevPacks(includeDevPacks: boolean): void {
    this.includeDevPacks = includeDevPacks;
    if (!includeDevPacks && this.getActive().manifest.isDevPack) {
      this.activeId = DEFAULT_PACK_ID;
    }
  }

  list(includeDevPacks = this.includeDevPacks): ParkPack[] {
    return Array.from(this.packs.values()).filter(
      (pack) => includeDevPacks || !pack.manifest.isDevPack,
    );
  }

  get(id: string): ParkPack {
    const pack = this.packs.get(id);
    if (!pack) {
      throw new Error(`Park pack "${id}" is not loaded`);
    }
    return pack;
  }

  loadDefault(): ParkPack {
    this.activeId = DEFAULT_PACK_ID;
    return this.get(DEFAULT_PACK_ID);
  }

  setActive(id: string): ParkPack {
    const pack = this.get(id);
    if (pack.manifest.isDevPack && !this.includeDevPacks) {
      throw new Error(`Dev pack "${id}" is hidden`);
    }
    this.activeId = id;
    return pack;
  }

  getActive(): ParkPack {
    return this.get(this.activeId);
  }

  selectForLocation(
    point: LatLon | null,
    options: PackSelectionOptions = {},
  ): ParkPack {
    const includeDevPacks = options.includeDevPacks ?? this.includeDevPacks;
    this.setIncludeDevPacks(includeDevPacks);

    if (options.manualPackId) {
      const manual = this.packs.get(options.manualPackId);
      if (manual && (includeDevPacks || !manual.manifest.isDevPack)) {
        this.activeId = manual.manifest.id;
        return manual;
      }
    }

    if (point) {
      const match = this.list(includeDevPacks).find((pack) =>
        isInsideBoundingBox(pack.manifest.boundingBox, point),
      );
      if (match) {
        this.activeId = match.manifest.id;
        return match;
      }
    }

    if (!this.list(includeDevPacks).some((pack) => pack.manifest.id === this.activeId)) {
      this.activeId = DEFAULT_PACK_ID;
    }
    return this.getActive();
  }
}

export function validatePack(pack: ParkPack): void {
  const { manifest, pois, dem, map } = pack;
  if (!manifest?.id || !manifest.name) {
    throw new Error('Park pack manifest is missing id or name');
  }
  if (!manifest.boundingBox || !manifest.center) {
    throw new Error(`Pack ${manifest.id} is missing bounds or center`);
  }
  if (typeof manifest.magneticDeclinationDeg !== 'number') {
    throw new Error(`Pack ${manifest.id} is missing magnetic declination`);
  }
  if (!Array.isArray(pois) || pois.length === 0) {
    throw new Error(`Pack ${manifest.id} has no POIs`);
  }
  if (!dem?.elevations || dem.elevations.length !== dem.cols * dem.rows) {
    throw new Error(`Pack ${manifest.id} DEM grid is incomplete`);
  }
  if (!map?.styleName) {
    throw new Error(`Pack ${manifest.id} is missing offline map config`);
  }
}

export const packManager = new PackManager();
