import {
  daySkyEvents,
  moonPosition,
  sampleSkyPath,
  sunPosition,
} from '../src/geo/astro';
import { projectToScreen } from '../src/geo/projection';

const rrg = { latitude: 37.82, longitude: -83.68 };
const camera = {
  width: 390,
  height: 844,
  horizontalFovDeg: 66,
  verticalFovDeg: 110,
};

describe('sun and moon path math', () => {
  it('places the June sun high near midday and below the horizon at midnight in RRG', () => {
    const noon = sunPosition(
      rrg.latitude,
      rrg.longitude,
      new Date(Date.UTC(2026, 5, 21, 17, 30)),
    );
    const night = sunPosition(
      rrg.latitude,
      rrg.longitude,
      new Date(Date.UTC(2026, 5, 21, 6, 0)),
    );
    expect(noon.elevationDeg).toBeGreaterThan(60);
    expect(night.elevationDeg).toBeLessThan(0);
    expect(noon.azimuthDeg).toBeGreaterThan(140);
    expect(noon.azimuthDeg).toBeLessThan(220);
  });

  it('finds sunrise before sunset and a golden-hour window on a summer day', () => {
    const events = daySkyEvents(rrg.latitude, rrg.longitude, new Date(2026, 5, 21, 12));
    expect(events.sunrise).toBeTruthy();
    expect(events.sunset).toBeTruthy();
    expect(events.sunrise!.getTime()).toBeLessThan(events.sunset!.getTime());
    expect(events.goldenHourEvening).toBeTruthy();
    expect(events.goldenHourEvening!.getTime()).toBeLessThan(events.sunset!.getTime());
  });

  it('returns finite moon coordinates and projects a sky sample with landmark math', () => {
    const moon = moonPosition(
      rrg.latitude,
      rrg.longitude,
      new Date(Date.UTC(2026, 5, 21, 22, 0)),
    );
    expect(Number.isFinite(moon.azimuthDeg)).toBe(true);
    expect(Number.isFinite(moon.elevationDeg)).toBe(true);
    const path = sampleSkyPath('sun', rrg.latitude, rrg.longitude, new Date(2026, 5, 21), 30);
    expect(path.length).toBeGreaterThan(20);
    const noon = path.find((sample) => sample.at.getHours() === 12) ?? path[24];
    const screen = projectToScreen(
      noon.azimuthDeg,
      noon.elevationDeg,
      noon.azimuthDeg,
      0,
      camera,
    );
    expect(screen.onScreen).toBe(true);
    expect(screen.x).toBeCloseTo(camera.width / 2, 0);
  });
});
