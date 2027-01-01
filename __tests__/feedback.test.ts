import {
  buildFeedbackFormUrl,
  FEEDBACK_ENTRY,
  FEEDBACK_FORM_BASE_URL,
  formatFeedbackAppInfo,
  formatFeedbackCoords,
} from '../src/utils/feedback';

describe('feedback form URL builder', () => {
  it('pre-fills a bug report with encoded app info and no coords field', () => {
    const url = buildFeedbackFormUrl({
      type: 'Bug report',
      appInfo: formatFeedbackAppInfo('Red River Gorge', 'android'),
    });
    expect(url.startsWith(`${FEEDBACK_FORM_BASE_URL}?`)).toBe(true);
    expect(url).toContain('usp=pp_url');
    expect(url).toContain(`${FEEDBACK_ENTRY.type}=${encodeURIComponent('Bug report')}`);
    expect(url).toContain(
      `${FEEDBACK_ENTRY.appInfo}=${encodeURIComponent('HikAR v1.1 · Pack: Red River Gorge · android')}`,
    );
    expect(url).not.toContain(FEEDBACK_ENTRY.coords);
  });

  it('pre-fills a missing landmark with GPS coordinates when a fix is available', () => {
    const coords = formatFeedbackCoords({ latitude: 37.772584, longitude: -83.684358 });
    expect(coords).toBe('37.77258, -83.68436');
    const url = buildFeedbackFormUrl({
      type: 'Missing landmark (POI)',
      coords,
      appInfo: formatFeedbackAppInfo('Red River Gorge', 'ios'),
    });
    expect(url).toContain(
      `${FEEDBACK_ENTRY.type}=${encodeURIComponent('Missing landmark (POI)')}`,
    );
    expect(url).toContain(
      `${FEEDBACK_ENTRY.coords}=${encodeURIComponent('37.77258, -83.68436')}`,
    );
  });

  it('omits the coordinates entry when GPS is unavailable', () => {
    expect(formatFeedbackCoords(null)).toBeNull();
    const url = buildFeedbackFormUrl({
      type: 'Missing landmark (POI)',
      coords: formatFeedbackCoords(null),
      appInfo: 'HikAR v1.1 · Pack: Aurora, Indiana · android',
    });
    expect(url).not.toContain(FEEDBACK_ENTRY.coords);
    expect(url).toContain(
      `${FEEDBACK_ENTRY.appInfo}=${encodeURIComponent('HikAR v1.1 · Pack: Aurora, Indiana · android')}`,
    );
  });

  it('URL-encodes spaces, commas, and reserved characters', () => {
    const url = buildFeedbackFormUrl({
      type: 'Feature request',
      coords: 'Natural Bridge & lodge',
      appInfo: 'HikAR v1.1 · Pack: Red River Gorge · android',
    });
    expect(url).toContain('Feature%20request');
    expect(url).toContain(encodeURIComponent('Natural Bridge & lodge'));
    expect(url).not.toContain('Natural Bridge & lodge');
    expect(url).toContain('%C2%B7');
  });
});
