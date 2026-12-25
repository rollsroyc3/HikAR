import { normalizeHeading } from './angles';

export const COMPASS_TAPE_OFFSETS = [-60, -45, -30, -15, 0, 15, 30, 45, 60];

export interface CompassTapeTick {
  offset: number;
  heading: number;
  label: string;
  major: boolean;
  center: boolean;
}

export function compassTapeLabel(heading: number): string {
  const rounded = Math.round(normalizeHeading(heading)) % 360;
  if (rounded % 90 === 0) {
    return ['N', 'E', 'S', 'W'][rounded / 90] ?? `${rounded}`;
  }
  if (rounded % 45 === 0) {
    const index = ((rounded - 45) / 90) | 0;
    return ['NE', 'SE', 'SW', 'NW'][index] ?? `${rounded}`;
  }
  return `${rounded}`;
}

export function buildCompassTapeTicks(headingDeg: number): CompassTapeTick[] {
  const heading = Number.isFinite(headingDeg) ? normalizeHeading(headingDeg) : 0;
  return COMPASS_TAPE_OFFSETS.map((offset) => {
    const tickHeading = normalizeHeading(heading + offset);
    const rounded = Math.round(tickHeading) % 360;
    return {
      offset,
      heading: tickHeading,
      label: compassTapeLabel(tickHeading),
      major: rounded % 45 === 0,
      center: offset === 0,
    };
  });
}
