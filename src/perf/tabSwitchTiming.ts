export function logTabSwitchTiming(label: string, startedAtMs: number): void {
  const elapsed = Date.now() - startedAtMs;
  // Field logging stays off unless Developer field logs are enabled.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { logFieldEvent } = require('../diagnostics/fieldLog') as typeof import('../diagnostics/fieldLog');
  logFieldEvent('tab_timing', { label, elapsedMs: elapsed });
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return;
  }
  // Dev-only timing so a blocked JS thread shows up in Metro logs.
  console.log(`[HikAR] ${label} ${elapsed}ms`);
}

export function markTabSwitch(label: string): number {
  const startedAtMs = Date.now();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      logTabSwitchTiming(label, startedAtMs);
    });
  });
  return startedAtMs;
}
