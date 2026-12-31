import { AppState, AppStateStatus, NativeModules } from 'react-native';
import { AppSettings } from '../storage/settings';
import { UserFix } from '../types';
import { FieldLogWriter, FieldSessionInfo } from './fieldLogWriter';
import { resolveNativeFs, readPowerStatus, consumeNativeCrash } from './nativeFs';
import { MemoryFs } from './memoryFs';
import { LogFs, joinPath } from './logFs';
import { buildFieldSample, buildMarkSnapshot, MarkSnapshot } from './markSnapshot';
import { takeFpsSample, setFpsMonitorRunning } from './sensorProbe';
import { buildStoreZip } from './zipStore';

interface RuntimeState {
  fix: UserFix | null;
  screen: string;
  packId: string;
  settings: AppSettings | null;
}

const runtime: RuntimeState = {
  fix: null,
  screen: 'camera',
  packId: '',
  settings: null,
};

let writer: FieldLogWriter | null = null;
let fsRef: LogFs | null = null;
let enabled = false;
let sampleTimer: ReturnType<typeof setInterval> | null = null;
let powerTimer: ReturnType<typeof setInterval> | null = null;
let appStateSub: { remove: () => void } | null = null;
let crashedPrevious = false;

export function fieldLogsEnabled(settings: AppSettings | null): boolean {
  return Boolean(settings?.developerMode && settings.fieldLogs);
}

export function updateFieldRuntime(next: Partial<RuntimeState>): void {
  if (next.fix !== undefined) {
    runtime.fix = next.fix;
  }
  if (next.screen !== undefined) {
    runtime.screen = next.screen;
  }
  if (next.packId !== undefined) {
    runtime.packId = next.packId;
  }
  if (next.settings !== undefined) {
    runtime.settings = next.settings;
  }
}

export function logFieldEvent(type: string, payload: Record<string, unknown> = {}): void {
  if (!enabled || !writer) {
    return;
  }
  writer.append({ t: new Date().toISOString(), type, ...payload });
}

export function previousSessionCrashed(): boolean {
  return crashedPrevious;
}

export function clearCrashNotice(): void {
  crashedPrevious = false;
}

async function ensureWriter(): Promise<FieldLogWriter | null> {
  if (writer) {
    return writer;
  }
  const nativeFs = await resolveNativeFs();
  fsRef = nativeFs ?? new MemoryFs();
  writer = new FieldLogWriter(fsRef);
  return writer;
}

export async function startFieldLogging(settings: AppSettings): Promise<void> {
  updateFieldRuntime({ settings });
  const shouldEnable = fieldLogsEnabled(settings);
  if (!shouldEnable) {
    await stopFieldLogging();
    return;
  }
  if (enabled) {
    return;
  }
  const active = await ensureWriter();
  if (!active) {
    return;
  }
  enabled = true;
  setFpsMonitorRunning(true);
  await active.startSession();
  const crashFlag = joinPath(fsRef!.documentDir(), 'field-logs', 'crash-pending.txt');
  const pending = await fsRef!.stat(crashFlag);
  const nativeCrash = await consumeNativeCrash();
  if (pending.exists || nativeCrash) {
    crashedPrevious = true;
    logFieldEvent('previous_crash', {
      nativeCrash: nativeCrash || null,
    });
    if (pending.exists) {
      await fsRef!.remove(crashFlag);
    }
  }
  logFieldEvent('app_start');
  sampleTimer = setInterval(() => {
    const fps = takeFpsSample();
    const sample = buildFieldSample({
      fix: runtime.fix,
      screen: runtime.screen,
      packId: runtime.packId,
      fps: fps.fps,
      droppedFrames: fps.dropped,
    });
    writer?.append({ t: new Date().toISOString(), type: 'sample', ...sample });
  }, 1000);
  powerTimer = setInterval(() => {
    readPowerStatus()
      .then((power) => {
        if (power) {
          logFieldEvent('power', power);
        }
      })
      .catch(() => undefined);
    NativeModules.FieldDiagnostics?.consumeMemoryWarning?.()
      .then((level: number | null) => {
        if (level != null) {
          logFieldEvent('low_memory', { level });
        }
      })
      .catch(() => undefined);
  }, 60000);
  appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
    logFieldEvent(state === 'active' ? 'foreground' : 'background', { state });
    writer?.flush().catch(() => undefined);
  });
}

export async function stopFieldLogging(): Promise<void> {
  enabled = false;
  setFpsMonitorRunning(false);
  if (sampleTimer) {
    clearInterval(sampleTimer);
    sampleTimer = null;
  }
  if (powerTimer) {
    clearInterval(powerTimer);
    powerTimer = null;
  }
  appStateSub?.remove();
  appStateSub = null;
  if (writer) {
    await writer.endSession();
  }
}

export async function flushFieldLog(): Promise<void> {
  await writer?.flush();
}

export async function recordCrash(error: unknown, source: string): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack ?? '' : '';
  const activeWriter = writer ?? (await ensureWriter());
  if (activeWriter && !activeWriter.activeSession) {
    await activeWriter.startSession();
  }
  writer = activeWriter;
  writer?.append(
    {
      t: new Date().toISOString(),
      type: 'crash',
      source,
      message,
      stack,
      tail: writer.recentTail(),
    },
    { force: true },
  );
  await writer?.flush();
  if (fsRef) {
    await fsRef.write(
      joinPath(fsRef.documentDir(), 'field-logs', 'crash-pending.txt'),
      new Date().toISOString(),
    );
  }
}

export async function listFieldSessions(): Promise<FieldSessionInfo[]> {
  const active = await ensureWriter();
  return active ? active.listSessions() : [];
}

export async function deleteAllFieldSessions(): Promise<void> {
  const active = await ensureWriter();
  await active?.deleteAllSessions();
}

export async function saveMark(input: {
  note: string;
  screenshotPath: string | null;
  cameraCaptured: boolean;
}): Promise<MarkSnapshot | null> {
  if (!enabled || !writer?.activeSession || !runtime.settings) {
    return null;
  }
  const fps = takeFpsSample();
  const snapshot = buildMarkSnapshot({
    note: input.note,
    screenshot: input.screenshotPath,
    cameraCaptured: input.cameraCaptured,
    sample: buildFieldSample({
      fix: runtime.fix,
      screen: runtime.screen,
      packId: runtime.packId,
      fps: fps.fps,
      droppedFrames: fps.dropped,
    }),
    settings: runtime.settings,
  });
  if (input.screenshotPath && fsRef) {
    try {
      const source = input.screenshotPath.replace('file://', '');
      const bytes = await fsRef.readBytes(source);
      const shotName = `mark-${Date.now()}.jpg`;
      const shotPath = joinPath(writer.activeSession.dirPath, shotName);
      await fsRef.writeBytes(shotPath, bytes);
      snapshot.screenshot = shotName;
    } catch {
      snapshot.screenshot = input.screenshotPath;
    }
  }
  writer.append({ ...snapshot }, { force: true });
  const markPath = joinPath(
    writer.activeSession.dirPath,
    `mark-${Date.now()}.json`,
  );
  await fsRef?.write(markPath, JSON.stringify(snapshot, null, 2));
  await writer.flush();
  return snapshot;
}

export async function exportSessionZip(session: FieldSessionInfo): Promise<string | null> {
  if (!fsRef) {
    await ensureWriter();
  }
  if (!fsRef) {
    return null;
  }
  const names = await fsRef.list(session.dirPath);
  const entries = [];
  for (const name of names) {
    const path = joinPath(session.dirPath, name);
    const stat = await fsRef.stat(path);
    if (!stat.exists || stat.size === 0 && !name.endsWith('.jsonl')) {
      if (!stat.exists) {
        continue;
      }
    }
    entries.push({
      name,
      data: await fsRef.readBytes(path),
    });
  }
  const zipPath = joinPath(fsRef.documentDir(), 'field-logs', `${session.id}.zip`);
  await fsRef.writeBytes(zipPath, buildStoreZip(entries));
  return zipPath;
}

export function currentLogFs(): LogFs | null {
  return fsRef;
}
