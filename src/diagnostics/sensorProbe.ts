export interface SensorProbe {
  magUt: number | null;
  rollDeg: number | null;
  pitchDeg: number | null;
}

const probe: SensorProbe = {
  magUt: null,
  rollDeg: null,
  pitchDeg: null,
};

export function updateSensorProbe(next: Partial<SensorProbe>): void {
  if (next.magUt !== undefined) {
    probe.magUt = next.magUt;
  }
  if (next.rollDeg !== undefined) {
    probe.rollDeg = next.rollDeg;
  }
  if (next.pitchDeg !== undefined) {
    probe.pitchDeg = next.pitchDeg;
  }
}

export function getSensorProbe(): SensorProbe {
  return probe;
}

const fps = {
  frames: 0,
  lastSecondFrames: 0,
  dropped: 0,
  lastTs: 0,
  running: false,
};

export function noteAnimationFrame(now: number): void {
  if (!fps.running) {
    return;
  }
  if (fps.lastTs > 0) {
    const delta = now - fps.lastTs;
    if (delta > 34) {
      fps.dropped += Math.max(1, Math.round(delta / 16.7) - 1);
    }
  }
  fps.lastTs = now;
  fps.frames += 1;
}

export function takeFpsSample(): { fps: number; dropped: number } {
  const sample = { fps: fps.frames, dropped: fps.dropped };
  fps.lastSecondFrames = fps.frames;
  fps.frames = 0;
  fps.dropped = 0;
  return sample;
}

export function setFpsMonitorRunning(running: boolean): void {
  fps.running = running;
  if (!running) {
    fps.frames = 0;
    fps.dropped = 0;
    fps.lastTs = 0;
  }
}

export function isFpsMonitorRunning(): boolean {
  return fps.running;
}
