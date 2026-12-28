export const FEEDBACK_FORM_BASE_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeNMM1QZrBBD1a8vZ0wKl2RWOJolUfw2ok12hkEMEZ_dFC3RA/viewform';

export const FEEDBACK_ENTRY = {
  type: 'entry.935314369',
  coords: 'entry.1926990957',
  appInfo: 'entry.1583279017',
} as const;

export type FeedbackType =
  | 'Bug report'
  | 'Feature request'
  | 'Missing landmark (POI)';

export interface FeedbackFormFields {
  type: FeedbackType | string;
  coords?: string | null;
  appInfo?: string | null;
}

export function formatFeedbackCoords(
  point: { latitude: number; longitude: number } | null | undefined,
): string | null {
  if (
    !point ||
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude)
  ) {
    return null;
  }
  return `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
}

export function formatFeedbackAppInfo(packName: string, platform: string): string {
  return `HikAR v1.1 · Pack: ${packName} · ${platform}`;
}

export function buildFeedbackFormUrl({
  type,
  coords,
  appInfo,
}: FeedbackFormFields): string {
  const params = [`usp=${encodeURIComponent('pp_url')}`];
  params.push(`${FEEDBACK_ENTRY.type}=${encodeURIComponent(type)}`);
  if (coords != null && coords.trim() !== '') {
    params.push(`${FEEDBACK_ENTRY.coords}=${encodeURIComponent(coords.trim())}`);
  }
  if (appInfo != null && appInfo.trim() !== '') {
    params.push(`${FEEDBACK_ENTRY.appInfo}=${encodeURIComponent(appInfo.trim())}`);
  }
  return `${FEEDBACK_FORM_BASE_URL}?${params.join('&')}`;
}
