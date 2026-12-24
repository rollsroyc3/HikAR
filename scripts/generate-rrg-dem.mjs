#!/usr/bin/env node
/**
 * Build a compact Red River Gorge elevation grid.
 *
 * Primary source: Mapzen / AWS Terrain Tiles SRTM skadi tile N37W084
 *   https://s3.amazonaws.com/elevation-tiles-prod/skadi/N37/N37W084.hgt.gz
 *
 * Fallback: USGS 3DEP Elevation Point Query Service, then a synthetic grid.
 *
 * Usage:
 *   node scripts/generate-rrg-dem.mjs
 *
 * Writes src/packs/rrg/dem.json
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '../src/packs/rrg/dem.json');

const BOUNDS = {
  west: -83.86,
  south: 37.70,
  east: -83.52,
  north: 37.88,
};

const COLS = 256;
const ROWS = 192;
const NODATA = -9999;
const SRTM_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N37/N37W084.hgt.gz';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cellCenter(col, row) {
  const lon = lerp(BOUNDS.west, BOUNDS.east, (col + 0.5) / COLS);
  const lat = lerp(BOUNDS.north, BOUNDS.south, (row + 0.5) / ROWS);
  return { lat, lon };
}

function sampleHgt(buffer, lat, lon) {
  // N37W084 covers 37..38 N and -84..-83 E. 3601 samples, row 0 = north.
  const size = 3601;
  const x = (lon - -84) * (size - 1);
  const y = (38 - lat) * (size - 1);
  const x0 = Math.max(0, Math.min(size - 2, Math.floor(x)));
  const y0 = Math.max(0, Math.min(size - 2, Math.floor(y)));
  const tx = x - x0;
  const ty = y - y0;

  const read = (col, row) => {
    const offset = (row * size + col) * 2;
    const value = buffer.readInt16BE(offset);
    return value === -32768 ? null : value;
  };

  const z00 = read(x0, y0);
  const z10 = read(x0 + 1, y0);
  const z01 = read(x0, y0 + 1);
  const z11 = read(x0 + 1, y0 + 1);
  if ([z00, z10, z01, z11].some((z) => z == null)) {
    return z00 ?? z10 ?? z01 ?? z11;
  }
  const z0 = z00 * (1 - tx) + z10 * tx;
  const z1 = z01 * (1 - tx) + z11 * tx;
  return Math.round((z0 * (1 - ty) + z1 * ty) * 10) / 10;
}

async function loadSrtmGrid() {
  console.log(`Downloading ${SRTM_URL}`);
  const res = await fetch(SRTM_URL, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    throw new Error(`SRTM download failed: HTTP ${res.status}`);
  }
  const gz = Buffer.from(await res.arrayBuffer());
  const hgt = gunzipSync(gz);
  const expected = 3601 * 3601 * 2;
  if (hgt.length !== expected) {
    throw new Error(`Unexpected HGT size ${hgt.length}, expected ${expected}`);
  }

  const elevations = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const { lat, lon } = cellCenter(col, row);
      const elev = sampleHgt(hgt, lat, lon);
      if (elev == null) {
        throw new Error(`No SRTM sample at ${lat},${lon}`);
      }
      elevations.push(elev);
    }
  }
  return { source: 'srtm-aws-terrain-n37w084', elevations };
}

async function fetchUsgs(lat, lon) {
  const url =
    `https://epqs.nationalmap.gov/v1/json?x=${lon}&y=${lat}` +
    `&wkid=4326&units=Meters&includeDate=false`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = await res.json();
  const value = Number(json.value);
  if (!Number.isFinite(value)) {
    throw new Error(`Bad elevation ${json.value}`);
  }
  return Math.round(value * 10) / 10;
}

async function loadUsgsGrid() {
  const elevations = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const { lat, lon } = cellCenter(col, row);
      elevations.push(await fetchUsgs(lat, lon));
    }
  }
  return { source: 'usgs-3dep-epqs', elevations };
}

function fallbackElevation(lat, lon) {
  const riverLat = 37.805 - 0.18 * (lon + 83.70);
  const distToRiver = Math.abs(lat - riverLat);
  const ridge = 355 + 35 * Math.sin((lon + 83.7) * 28) + 18 * Math.cos((lat - 37.78) * 40);
  const valley = 235 + 20 * Math.sin((lon + 83.65) * 16);
  const t = Math.min(1, distToRiver / 0.035);
  return Math.round((valley + (ridge - valley) * t) * 10) / 10;
}

function loadFallbackGrid() {
  const elevations = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const { lat, lon } = cellCenter(col, row);
      elevations.push(fallbackElevation(lat, lon));
    }
  }
  return { source: 'fallback-synthetic', elevations };
}

async function main() {
  let result;
  try {
    result = await loadSrtmGrid();
  } catch (srtmErr) {
    console.warn('SRTM download failed:', srtmErr.message);
    try {
      result = await loadUsgsGrid();
    } catch (usgsErr) {
      console.warn('USGS download failed:', usgsErr.message);
      result = loadFallbackGrid();
    }
  }

  const finite = result.elevations.filter((v) => Number.isFinite(v) && v !== NODATA);
  const grid = {
    id: 'rrg-dem-3dep',
    source: result.source,
    units: 'meters',
    crs: 'EPSG:4326',
    nodata: NODATA,
    west: BOUNDS.west,
    south: BOUNDS.south,
    east: BOUNDS.east,
    north: BOUNDS.north,
    cols: COLS,
    rows: ROWS,
    minElevation: Math.min(...finite),
    maxElevation: Math.max(...finite),
    elevations: result.elevations,
  };

  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(grid));
  console.log(
    `Wrote ${OUT_PATH} (${COLS}x${ROWS}, ${result.source}, ${grid.minElevation}-${grid.maxElevation} m)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
