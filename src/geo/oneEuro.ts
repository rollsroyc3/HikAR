import { headingDelta, normalizeHeading } from './angles';

export interface OneEuroOptions {
  minCutoff?: number;
  beta?: number;
  dCutoff?: number;
  deadband?: number;
}

function smoothingFactor(dt: number, cutoff: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / Math.max(dt, 1e-3));
}

/**
 * Adaptive One-Euro filter: heavy smoothing when still, snappy when moving.
 * Heading mode unwraps across 0°/360° and ignores micro-tremor inside `deadband`.
 */
export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private readonly deadband: number;
  private readonly angular: boolean;
  private initialized = false;
  private lastTime = 0;
  private hat = 0;
  private dHat = 0;

  constructor(options: OneEuroOptions = {}, angular = false) {
    this.minCutoff = options.minCutoff ?? 1.1;
    this.beta = options.beta ?? 0.04;
    this.dCutoff = options.dCutoff ?? 1.0;
    this.deadband = options.deadband ?? 0;
    this.angular = angular;
  }

  reset(value?: number): void {
    this.initialized = value != null;
    this.hat = value ?? 0;
    this.dHat = 0;
    this.lastTime = 0;
  }

  filter(value: number, timestampMs: number): number {
    if (!this.initialized) {
      this.initialized = true;
      this.hat = this.angular ? normalizeHeading(value) : value;
      this.lastTime = timestampMs;
      this.dHat = 0;
      return this.hat;
    }

    const dt = Math.max(0.008, (timestampMs - this.lastTime) / 1000);
    this.lastTime = timestampMs;

    const rawDelta = this.angular
      ? headingDelta(this.hat, value)
      : value - this.hat;

    if (Math.abs(rawDelta) < this.deadband && Math.abs(this.dHat) < 8) {
      return this.hat;
    }

    const dx = rawDelta / dt;
    const dAlpha = smoothingFactor(dt, this.dCutoff);
    this.dHat = dAlpha * dx + (1 - dAlpha) * this.dHat;

    const cutoff = this.minCutoff + this.beta * Math.abs(this.dHat);
    const alpha = smoothingFactor(dt, cutoff);
    const next = this.hat + alpha * rawDelta;
    this.hat = this.angular ? normalizeHeading(next) : next;
    return this.hat;
  }
}

export function createHeadingFilter(): OneEuroFilter {
  return new OneEuroFilter(
    { minCutoff: 0.9, beta: 0.035, dCutoff: 1.0, deadband: 0.28 },
    true,
  );
}

export function createPitchFilter(): OneEuroFilter {
  return new OneEuroFilter(
    { minCutoff: 1.0, beta: 0.03, dCutoff: 1.0, deadband: 0.18 },
    false,
  );
}

export function createScreenFilter(): OneEuroFilter {
  return new OneEuroFilter(
    { minCutoff: 1.4, beta: 0.02, dCutoff: 1.0, deadband: 0.6 },
    false,
  );
}
