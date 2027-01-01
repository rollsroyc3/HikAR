import { LogFs, joinPath } from './logFs';

export const SESSION_CAP_BYTES = 20 * 1024 * 1024;
export const MAX_SESSIONS = 10;
export const FLUSH_INTERVAL_MS = 3000;
export const LOG_TAIL_LINES = 80;

export interface FieldSessionInfo {
  id: string;
  fileName: string;
  startedAt: number;
  endedAt: number | null;
  durationMs: number;
  sizeBytes: number;
  logPath: string;
  dirPath: string;
}

export interface FieldLogRecord {
  t: string;
  type: string;
  [key: string]: unknown;
}

function parseSessionStamp(id: string): number | null {
  const match = /^session-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/.exec(id);
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute, second] = match;
  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  ).getTime();
}

function stamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export class FieldLogWriter {
  private buffer: string[] = [];
  private tail: string[] = [];
  private bytesWritten = 0;
  private capped = false;
  private session: FieldSessionInfo | null = null;
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private flushing: Promise<void> = Promise.resolve();

  constructor(
    private readonly fs: LogFs,
    private readonly rootDir = joinPath(fs.documentDir(), 'field-logs'),
  ) {}

  get activeSession(): FieldSessionInfo | null {
    return this.session;
  }

  recentTail(): string[] {
    return [...this.tail];
  }

  async startSession(now = new Date()): Promise<FieldSessionInfo> {
    await this.fs.mkdir(this.rootDir);
    await this.rotateSessions();
    const id = `session-${stamp(now)}`;
    const dirPath = joinPath(this.rootDir, id);
    const logPath = joinPath(dirPath, `${id}.jsonl`);
    await this.fs.mkdir(dirPath);
    await this.fs.write(logPath, '');
    this.buffer = [];
    this.tail = [];
    this.bytesWritten = 0;
    this.capped = false;
    this.session = {
      id,
      fileName: `${id}.jsonl`,
      startedAt: now.getTime(),
      endedAt: null,
      durationMs: 0,
      sizeBytes: 0,
      logPath,
      dirPath,
    };
    this.startFlushTimer();
    this.append({ t: now.toISOString(), type: 'session_start', sessionId: id });
    await this.flush();
    return this.session;
  }

  append(record: FieldLogRecord, options?: { force?: boolean }): void {
    if (!this.session) {
      return;
    }
    const line = `${JSON.stringify(record)}\n`;
    const size = line.length;
    if (this.capped && !options?.force) {
      return;
    }
    if (!this.capped && this.bytesWritten + size > SESSION_CAP_BYTES && !options?.force) {
      this.capped = true;
      const capLine = `${JSON.stringify({
        t: new Date().toISOString(),
        type: 'log_cap',
        capBytes: SESSION_CAP_BYTES,
      })}\n`;
      this.buffer.push(capLine);
      this.remember(capLine);
      this.bytesWritten += capLine.length;
      return;
    }
    this.buffer.push(line);
    this.remember(line);
    this.bytesWritten += size;
    if (this.session) {
      this.session.sizeBytes = this.bytesWritten;
    }
  }

  async flush(): Promise<void> {
    this.flushing = this.flushing.then(() => this.flushNow());
    await this.flushing;
  }

  async flushSoon(): Promise<void> {
    await this.flush();
  }

  async endSession(now = new Date()): Promise<void> {
    if (!this.session) {
      return;
    }
    this.append({ t: now.toISOString(), type: 'session_end' }, { force: true });
    this.session.endedAt = now.getTime();
    this.session.durationMs = now.getTime() - this.session.startedAt;
    await this.flush();
    this.stopFlushTimer();
  }

  async listSessions(): Promise<FieldSessionInfo[]> {
    await this.fs.mkdir(this.rootDir);
    const names = (await this.fs.list(this.rootDir))
      .filter((name) => name.startsWith('session-'))
      .sort();
    const sessions: FieldSessionInfo[] = [];
    for (const id of names) {
      const dirPath = joinPath(this.rootDir, id);
      const logPath = joinPath(dirPath, `${id}.jsonl`);
      const stat = await this.fs.stat(logPath);
      if (!stat.exists) {
        continue;
      }
      const startedAt = parseSessionStamp(id) ?? stat.mtimeMs;
      sessions.push({
        id,
        fileName: `${id}.jsonl`,
        startedAt,
        endedAt: stat.mtimeMs,
        durationMs: Math.max(0, stat.mtimeMs - startedAt),
        sizeBytes: stat.size,
        logPath,
        dirPath,
      });
    }
    return sessions.reverse();
  }

  async deleteAllSessions(): Promise<void> {
    const sessions = await this.listSessions();
    for (const session of sessions) {
      if (this.session?.id === session.id) {
        continue;
      }
      await this.fs.remove(session.dirPath);
    }
  }

  private remember(line: string): void {
    this.tail.push(line.trimEnd());
    if (this.tail.length > LOG_TAIL_LINES) {
      this.tail.shift();
    }
  }

  private async flushNow(): Promise<void> {
    if (!this.session || this.buffer.length === 0) {
      return;
    }
    const chunk = this.buffer.join('');
    this.buffer = [];
    await this.fs.append(this.session.logPath, chunk);
    const stat = await this.fs.stat(this.session.logPath);
    this.session.sizeBytes = stat.size;
  }

  private async rotateSessions(): Promise<void> {
    const sessions = await this.listSessions();
    const extra = sessions.slice(MAX_SESSIONS - 1);
    for (const session of extra) {
      await this.fs.remove(session.dirPath);
    }
  }

  private startFlushTimer(): void {
    this.stopFlushTimer();
    this.flushTimer = setInterval(() => {
      this.flush().catch(() => undefined);
    }, FLUSH_INTERVAL_MS);
  }

  private stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }
}
