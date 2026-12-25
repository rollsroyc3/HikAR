export const SHEET_ENTER_MS = 240;
export const SHEET_EXIT_MS = 180;
export const SHEET_BACKDROP_OPACITY = 0.28;

export function sheetOffscreenY(windowHeight: number): number {
  return Number.isFinite(windowHeight) && windowHeight > 0 ? windowHeight : 844;
}
