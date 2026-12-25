export const SWIPE_DISMISS_DISTANCE = 64;
export const SWIPE_DISMISS_VELOCITY = 0.7;
export const SWIPE_CLAIM_DY = 8;

export function shouldDismissSwipe(dy: number, vy: number): boolean {
  if (!Number.isFinite(dy) || !Number.isFinite(vy)) {
    return false;
  }
  return dy > SWIPE_DISMISS_DISTANCE || (dy > 0 && vy > SWIPE_DISMISS_VELOCITY);
}

export function clampSwipeTranslateY(dy: number): number {
  if (!Number.isFinite(dy)) {
    return 0;
  }
  return Math.max(0, dy);
}

export function shouldClaimSwipe(dy: number, dx: number): boolean {
  return dy > SWIPE_CLAIM_DY && dy > Math.abs(dx);
}
