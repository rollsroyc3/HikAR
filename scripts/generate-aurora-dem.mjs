#!/usr/bin/env node
/**
 * Build a compact Aurora, Indiana / Dearborn County elevation grid.
 *
 * Tiles:
 *   N38W085 covers 38..39 N, 85..84 W
 *   N39W085 covers 39..40 N, 85..84 W
 *
 * Usage:
 *   node scripts/generate-aurora-dem.mjs
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = join(__dirname, '../src/packs/aurora/dem.json');

const BOUNDS = {
  west: -85.05,
  south: 38.95,
  east: -84.78,
  north: 39.18,
};

const COLS = 160;
const ROWS = 128;
const NODATA = -9999;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cellCenter(col, row) {
  return {
    lon: lerp(BOUNDS.west, BOUNDS.east, (col + 0.5) / COLS),
    lat: lerp(BOUNDS.north, BOUNDS.south, (row + 0.5) / ROWS),
  };
}

async function loadTile(name) {
  const url = `https://s3.amazonaws.com/elevation-tiles-prod/skadi/${name.slice(0, 3)}/${name}.hgt.gz`;
  console.log(`Downloading ${url}`);
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    throw new Error(`SRTM download failed for ${name}: HTTP ${res.status}`);
  }
  const hgt = gunzipSync(Buffer.from(await res.arrayBuffer()));
  const expected = 3601 * 3601 * 2;
  if (hgt.length !== expected) {
    throw new Error(`Unexpected HGT size for ${name}: ${hgt.length}`);
  }
  return hgt;
}

function tileFor(lat, lon) {
  const ns = lat >= 39 ? 'N39' : 'N38';
  const ew = lon < -85 ? 'W086' : 'W085';
  return {
    name: `${ns}${ew}`,
    south: lat >= 39 ? 39 : 38,
    west: lon < -85 ? -86 : -85,
  };
}

function sampleTile(buffer, lat, lon, south, west) {
  const size = 3601;
  const x = (lon - west) * (size - 1);
  const y = (south + 1 - lat) * (size - 1);
  const x0 = Math.max(0, Math.min(size - 2, Math.floor(x)));
  const y0 = Math.max(0, Math.min(size - 2, Math.floor(y)));
  const tx = x - x0;
  const ty = y - y0;
  const read = (col, row) => {
    const value = buffer.readInt16BE((row * size + col) * 2);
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

function fallbackElevation(lat, lon) {
  const river = 140 + 8 * Math.sin((lon + 84.9) * 30);
  const bluff = 210 + 25 * Math.cos((lat - 39.05) * 40);
  const inland = Math.min(1, Math.max(0, (-84.90 - lon) / 0.08));
  return Math.round((river + (bluff - river) * inland) * 10) / 10;
}

async function main() {
  let source = 'srtm-aws-terrain-aurora';
  let elevations;
  try {
    const tiles = {
      N38W085: await loadTile('N38W085'),
      N38W086: await loadTile('N38W086'),
      N39W085: await loadTile('N39W085'),
      N39W086: await loadTile('N39W086'),
    };
    elevations = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const { lat, lon } = cellCenter(col, row);
        const tile = tileFor(lat, lon);
        const elev = sampleTile(tiles[tile.name], lat, lon, tile.south, tile.west);
        if (elev == null || elev < 50 || elev > 500) {
          throw new Error(`Implausible SRTM sample ${elev} at ${lat},${lon}`);
        }
        elevations.push(elev);
      }
    }
  } catch (err) {
    console.warn('SRTM download failed, writing fallback grid:', err.message);
    source = 'fallback-synthetic';
    elevations = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const { lat, lon } = cellCenter(col, row);
        elevations.push(fallbackElevation(lat, lon));
      }
    }
  }

  const finite = elevations.filter((v) => Number.isFinite(v) && v !== NODATA);
  const grid = {
    id: 'aurora-in-dem',
    source,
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
    elevations,
  };

  await mkdir(dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(grid));
  console.log(
    `Wrote ${OUT_PATH} (${COLS}x${ROWS}, ${source}, ${grid.minElevation}-${grid.maxElevation} m)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
