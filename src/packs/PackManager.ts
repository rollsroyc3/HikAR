import { ParkPack, PointOfInterest } from '../types';
import rrgManifest from './rrg/manifest.json';
import rrgPois from './rrg/pois.json';
import rrgDem from './rrg/dem.json';
import rrgMap from './rrg/map.json';

export const DEFAULT_PACK_ID = 'red-river-gorge';

const BUNDLED_PACKS: Record<string, ParkPack> = {
  'red-river-gorge': {
    manifest: rrgManifest as ParkPack['manifest'],
    pois: rrgPois as PointOfInterest[],
    dem: rrgDem as ParkPack['dem'],
    map: rrgMap as ParkPack['map'],
  },
};

export class PackManager {
  private packs = new Map<string, ParkPack>();
  private activeId: string = DEFAULT_PACK_ID;

  constructor(initialPacks: ParkPack[] = Object.values(BUNDLED_PACKS)) {
    initialPacks.forEach((pack) => this.register(pack));
  }

  register(pack: ParkPack): void {
    validatePack(pack);
    this.packs.set(pack.manifest.id, pack);
  }

  list(): ParkPack[] {
    return Array.from(this.packs.values());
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
    this.activeId = id;
    return pack;
  }

  getActive(): ParkPack {
    return this.get(this.activeId);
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
