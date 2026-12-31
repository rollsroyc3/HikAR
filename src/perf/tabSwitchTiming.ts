export function logTabSwitchTiming(label: string, startedAtMs: number): void {
  if (typeof __DEV__ === 'undefined' || !__DEV__) {
    return;
  }
  const elapsed = Date.now() - startedAtMs;
  // Dev-only timing so a blocked JS thread shows up in Metro logs.
  console.log(`[HikAR] ${label} ${elapsed}ms`);
}

export function markTabSwitch(label: string): number {
  const startedAtMs = Date.now();
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        logTabSwitchTiming(label, startedAtMs);
      });
    });
  }
  return startedAtMs;
}
