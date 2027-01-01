import { packManager } from '../src/packs/PackManager';
import {
  buildHillshadePolygons,
  HILLSHADE_SHADE_BANDS,
} from '../src/geo/contours';
import { cachedHillshade } from '../src/map/terrainCache';
import {
  clearMapCamera,
  recalledMapCamera,
  rememberMapCamera,
} from '../src/map/mapCameraStore';
import { showsBundledReliefUnderlay } from '../src/map/styles';

describe('bundled relief fallback', () => {
  const pack = packManager.get('red-river-gorge');

  it('merges the RRG hillshade into shade bands instead of one polygon per DEM cell', () => {
    const hillshade = buildHillshadePolygons(pack.dem);
    const cellCount = pack.dem.cols * pack.dem.rows;

    expect(pack.dem.cols).toBe(256);
    expect(pack.dem.rows).toBe(192);
    expect(cellCount).toBe(49152);
    expect(hillshade.features.length).toBeGreaterThan(0);
    expect(hillshade.features.length).toBeLessThanOrEqual(HILLSHADE_SHADE_BANDS);
    expect(hillshade.features.every((feature) => feature.geometry.type === 'MultiPolygon')).toBe(
      true,
    );
    const polygonCount = hillshade.features.reduce(
      (count, feature) => count + feature.geometry.coordinates.length,
      0,
    );
    expect(polygonCount).toBe(cellCount);
    expect(cachedHillshade(pack)).toBe(cachedHillshade(pack));
  });

  it('keeps relief unmounted while online tiles or a ready offline pack can render', () => {
    expect(showsBundledReliefUnderlay({ online: true, packReady: false })).toBe(false);
    expect(showsBundledReliefUnderlay({ online: false, packReady: true })).toBe(false);
    expect(showsBundledReliefUnderlay({ online: false, packReady: false })).toBe(true);
  });

  it('restores the last map camera after the MapView unmounts', () => {
    clearMapCamera();
    rememberMapCamera(pack.manifest.id, {
      center: [-83.62, 37.82],
      zoom: 13.5,
      bearing: 42,
    });
    expect(recalledMapCamera(pack.manifest.id)).toEqual({
      center: [-83.62, 37.82],
      zoom: 13.5,
      bearing: 42,
    });
    clearMapCamera(pack.manifest.id);
    expect(recalledMapCamera(pack.manifest.id)).toBeNull();
  });
});
