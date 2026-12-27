import { normalizeHeading, toDegrees, toRadians } from './angles';

export interface SkyBodyPosition {
  azimuthDeg: number;
  elevationDeg: number;
}

export interface DaySkyEvents {
  sunrise: Date | null;
  sunset: Date | null;
  goldenHourMorning: Date | null;
  goldenHourEvening: Date | null;
}

const SUN_HORIZON_DEG = -0.833;
const GOLDEN_HOUR_DEG = 6;

function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

function solarMeanAnomaly(jd: number): number {
  return toRadians(357.5291 + 0.98560028 * (jd - 2451545));
}

function eclipticLongitude(jd: number): number {
  const g = solarMeanAnomaly(jd);
  const q = 280.459 + 0.98564736 * (jd - 2451545);
  const L = q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
  return toRadians(((L % 360) + 360) % 360);
}

function sunEquatorial(jd: number): { ra: number; dec: number } {
  const lambda = eclipticLongitude(jd);
  const epsilon = toRadians(23.439 - 0.00000036 * (jd - 2451545));
  const ra = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(epsilon) * Math.sin(lambda));
  return { ra, dec };
}

function localSiderealDeg(jd: number, longitudeDeg: number): number {
  const t = (jd - 2451545) / 36525;
  const gmst =
    280.46061837 +
    360.98564736629 * (jd - 2451545) +
    0.000387933 * t * t -
    (t * t * t) / 38710000;
  return normalizeHeading(gmst + longitudeDeg);
}

function equatorialToHorizontal(
  ra: number,
  dec: number,
  latitudeDeg: number,
  lstDeg: number,
): SkyBodyPosition {
  const ha = toRadians(lstDeg) - ra;
  const lat = toRadians(latitudeDeg);
  const sinEl =
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  const elevationDeg = toDegrees(Math.asin(Math.min(1, Math.max(-1, sinEl))));
  const azimuthDeg = normalizeHeading(
    toDegrees(
      Math.atan2(
        -Math.sin(ha),
        Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha),
      ),
    ),
  );
  return { azimuthDeg, elevationDeg };
}

export function sunPosition(
  latitudeDeg: number,
  longitudeDeg: number,
  date: Date,
): SkyBodyPosition {
  const jd = julianDay(date);
  const { ra, dec } = sunEquatorial(jd);
  return equatorialToHorizontal(ra, dec, latitudeDeg, localSiderealDeg(jd, longitudeDeg));
}

export function moonPosition(
  latitudeDeg: number,
  longitudeDeg: number,
  date: Date,
): SkyBodyPosition {
  const jd = julianDay(date);
  const d = jd - 2451543.5;
  const N = toRadians(125.1228 - 0.0529538083 * d);
  const i = toRadians(5.1454);
  const w = toRadians(318.0634 + 0.1643573223 * d);
  const a = 60.2666;
  const e = 0.0549;
  const M = toRadians(115.3654 + 13.0649929509 * d);
  const E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);
  const xh = r * (Math.cos(N) * Math.cos(v + w) - Math.sin(N) * Math.sin(v + w) * Math.cos(i));
  const yh = r * (Math.sin(N) * Math.cos(v + w) + Math.cos(N) * Math.sin(v + w) * Math.cos(i));
  const zh = r * (Math.sin(v + w) * Math.sin(i));
  const lonecl = Math.atan2(yh, xh);
  const latecl = Math.atan2(zh, Math.hypot(xh, yh));
  const epsilon = toRadians(23.4393 - 3.563e-7 * d);
  const ra = Math.atan2(
    Math.sin(lonecl) * Math.cos(epsilon) - Math.tan(latecl) * Math.sin(epsilon),
    Math.cos(lonecl),
  );
  const dec = Math.asin(
    Math.sin(latecl) * Math.cos(epsilon) +
      Math.cos(latecl) * Math.sin(epsilon) * Math.sin(lonecl),
  );
  return equatorialToHorizontal(ra, dec, latitudeDeg, localSiderealDeg(jd, longitudeDeg));
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function findElevationCrossing(
  latitudeDeg: number,
  longitudeDeg: number,
  day: Date,
  targetElevationDeg: number,
  rising: boolean,
): Date | null {
  const start = startOfLocalDay(day).getTime();
  let previous = sunPosition(latitudeDeg, longitudeDeg, new Date(start)).elevationDeg;
  for (let minute = 2; minute <= 24 * 60; minute += 2) {
    const at = new Date(start + minute * 60000);
    const elevation = sunPosition(latitudeDeg, longitudeDeg, at).elevationDeg;
    const crossed = rising
      ? previous < targetElevationDeg && elevation >= targetElevationDeg
      : previous > targetElevationDeg && elevation <= targetElevationDeg;
    if (crossed) {
      return at;
    }
    previous = elevation;
  }
  return null;
}

function nextCrossingAfter(
  latitudeDeg: number,
  longitudeDeg: number,
  after: Date,
  targetElevationDeg: number,
  rising: boolean,
): Date | null {
  const start = after.getTime();
  let previous = sunPosition(latitudeDeg, longitudeDeg, after).elevationDeg;
  for (let minute = 2; minute <= 24 * 60; minute += 2) {
    const at = new Date(start + minute * 60000);
    const elevation = sunPosition(latitudeDeg, longitudeDeg, at).elevationDeg;
    const crossed = rising
      ? previous < targetElevationDeg && elevation >= targetElevationDeg
      : previous > targetElevationDeg && elevation <= targetElevationDeg;
    if (crossed) {
      return at;
    }
    previous = elevation;
  }
  return null;
}

export function daySkyEvents(
  latitudeDeg: number,
  longitudeDeg: number,
  date: Date,
): DaySkyEvents {
  const sunrise = findElevationCrossing(latitudeDeg, longitudeDeg, date, SUN_HORIZON_DEG, true);
  let sunset = findElevationCrossing(latitudeDeg, longitudeDeg, date, SUN_HORIZON_DEG, false);
  if (sunrise && (!sunset || sunset.getTime() <= sunrise.getTime())) {
    sunset = nextCrossingAfter(latitudeDeg, longitudeDeg, sunrise, SUN_HORIZON_DEG, false);
  }
  const goldenHourMorning = findElevationCrossing(
    latitudeDeg,
    longitudeDeg,
    date,
    GOLDEN_HOUR_DEG,
    true,
  );
  let goldenHourEvening = findElevationCrossing(
    latitudeDeg,
    longitudeDeg,
    date,
    GOLDEN_HOUR_DEG,
    false,
  );
  if (
    goldenHourMorning &&
    (!goldenHourEvening || goldenHourEvening.getTime() <= goldenHourMorning.getTime())
  ) {
    goldenHourEvening = nextCrossingAfter(
      latitudeDeg,
      longitudeDeg,
      goldenHourMorning,
      GOLDEN_HOUR_DEG,
      false,
    );
  }
  return {
    sunrise,
    sunset,
    goldenHourMorning,
    goldenHourEvening,
  };
}

export function sampleSkyPath(
  body: 'sun' | 'moon',
  latitudeDeg: number,
  longitudeDeg: number,
  date: Date,
  stepMinutes = 12,
): Array<SkyBodyPosition & { at: Date }> {
  const start = startOfLocalDay(date).getTime();
  const samples: Array<SkyBodyPosition & { at: Date }> = [];
  for (let minute = 0; minute <= 24 * 60; minute += stepMinutes) {
    const at = new Date(start + minute * 60000);
    const position =
      body === 'sun'
        ? sunPosition(latitudeDeg, longitudeDeg, at)
        : moonPosition(latitudeDeg, longitudeDeg, at);
    samples.push({ ...position, at });
  }
  return samples;
}

export function formatLocalTime(date: Date | null): string {
  if (!date) {
    return '—';
  }
  const hours = date.getHours();
  const minutes = date.getMinutes();
  return `${hours % 12 || 12}:${minutes.toString().padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function dateAtMinutes(day: Date, minutes: number): Date {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(minutes)));
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Math.floor(clamped / 60),
    clamped % 60,
    0,
    0,
  );
}
