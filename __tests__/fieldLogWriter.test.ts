import { MemoryFs } from '../src/diagnostics/memoryFs';
import {
  FieldLogWriter,
  MAX_SESSIONS,
  SESSION_CAP_BYTES,
} from '../src/diagnostics/fieldLogWriter';
import { buildMarkSnapshot } from '../src/diagnostics/markSnapshot';
import { DEFAULT_SETTINGS } from '../src/storage/settings';
import { joinPath } from '../src/diagnostics/logFs';

describe('field log writer', () => {
  it('flushes buffered JSONL and keeps only the newest sessions', async () => {
    const fs = new MemoryFs();
    const writer = new FieldLogWriter(fs);
    for (let i = 0; i < MAX_SESSIONS + 2; i++) {
      const started = new Date(2026, 11, 31, 8, 0, i);
      await writer.startSession(started);
      writer.append({ t: started.toISOString(), type: 'sample', n: i });
      await writer.flush();
      await writer.endSession(new Date(started.getTime() + 5000));
    }
    const sessions = await writer.listSessions();
    expect(sessions.length).toBeLessThanOrEqual(MAX_SESSIONS);
    const newest = sessions[0];
    const text = await fs.read(newest.logPath);
    expect(text).toContain('"type":"session_start"');
    expect(text).toContain('"type":"sample"');
  });

  it('stops ordinary samples at the session size cap and still flushes', async () => {
    const fs = new MemoryFs();
    const writer = new FieldLogWriter(fs);
    const session = await writer.startSession(new Date(2026, 11, 31, 9, 0, 0));
    writer.append({
      t: new Date().toISOString(),
      type: 'sample',
      payload: 'x'.repeat(SESSION_CAP_BYTES),
    });
    await writer.flush();
    writer.append({ t: new Date().toISOString(), type: 'sample', payload: 'after-cap' });
    await writer.flush();
    const text = await fs.read(session.logPath);
    expect(text).toContain('"type":"log_cap"');
    expect(text).not.toContain('after-cap');
    writer.append(
      { t: new Date().toISOString(), type: 'crash', message: 'boom' },
      { force: true },
    );
    await writer.flush();
    expect(await fs.read(session.logPath)).toContain('"type":"crash"');
    await writer.endSession();
  });

  it('builds a mark snapshot with markers, filters, and screenshot metadata', () => {
    const snapshot = buildMarkSnapshot({
      note: 'label jumped',
      screenshot: 'mark-1.jpg',
      cameraCaptured: false,
      sample: {
        gps: {
          latitude: 37.82,
          longitude: -83.62,
          accuracyMeters: 6,
          altitudeMeters: 340,
          speedMps: 1.2,
        },
        headingDeg: 14,
        compassAccuracy: 'high',
        magUt: 48,
        pitchDeg: 2,
        rollDeg: 1,
        screen: 'preview',
        packId: 'red-river-gorge',
        labels: 3,
        edgePills: 2,
        clusters: 1,
        fps: 58,
        droppedFrames: 1,
      },
      settings: DEFAULT_SETTINGS,
    });
    expect(snapshot.type).toBe('mark');
    expect(snapshot.note).toBe('label jumped');
    expect(snapshot.cameraCaptured).toBe(false);
    expect(snapshot.sample.screen).toBe('preview');
    expect(snapshot.filters.maxDistanceMeters).toBe(DEFAULT_SETTINGS.maxDistanceMeters);
    expect(snapshot.settings.fieldLogs).toBe(true);
    expect(Array.isArray(snapshot.markers)).toBe(true);
    expect(joinPath('docs', 'field-logs', 'a.jsonl')).toContain('field-logs');
  });
});
