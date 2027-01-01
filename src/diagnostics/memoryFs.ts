import { LogFileStat, LogFs, joinPath } from './logFs';

function encode(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    bytes[i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
}

function decode(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i++) {
    text += String.fromCharCode(bytes[i]);
  }
  return text;
}

export class MemoryFs implements LogFs {
  private files = new Map<string, { bytes: Uint8Array; mtimeMs: number }>();
  private dirs = new Set<string>(['memory://docs']);

  documentDir(): string {
    return 'memory://docs';
  }

  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }

  async append(path: string, text: string): Promise<void> {
    const previous = this.files.get(path)?.bytes ?? new Uint8Array();
    const next = encode(text);
    const merged = new Uint8Array(previous.length + next.length);
    merged.set(previous, 0);
    merged.set(next, previous.length);
    this.files.set(path, { bytes: merged, mtimeMs: Date.now() });
  }

  async write(path: string, text: string): Promise<void> {
    this.files.set(path, {
      bytes: encode(text),
      mtimeMs: Date.now(),
    });
  }

  async writeBytes(path: string, bytes: Uint8Array): Promise<void> {
    this.files.set(path, { bytes, mtimeMs: Date.now() });
  }

  async read(path: string): Promise<string> {
    const file = this.files.get(path);
    if (!file) {
      throw new Error(`missing ${path}`);
    }
    return decode(file.bytes);
  }

  async readBytes(path: string): Promise<Uint8Array> {
    const file = this.files.get(path);
    if (!file) {
      throw new Error(`missing ${path}`);
    }
    return file.bytes;
  }

  async list(path: string): Promise<string[]> {
    const prefix = path.endsWith('/') ? path : `${path}/`;
    const names = new Set<string>();
    for (const key of [...this.files.keys(), ...this.dirs]) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      const rest = key.slice(prefix.length);
      const name = rest.split('/')[0];
      if (name) {
        names.add(name);
      }
    }
    return [...names];
  }

  async stat(path: string): Promise<LogFileStat> {
    const file = this.files.get(path);
    if (file) {
      return { exists: true, size: file.bytes.length, mtimeMs: file.mtimeMs };
    }
    if (this.dirs.has(path)) {
      return { exists: true, size: 0, mtimeMs: 0 };
    }
    return { exists: false, size: 0, mtimeMs: 0 };
  }

  async remove(path: string): Promise<void> {
    this.files.delete(path);
    this.dirs.delete(path);
    const prefix = `${path}/`;
    for (const key of [...this.files.keys()]) {
      if (key.startsWith(prefix)) {
        this.files.delete(key);
      }
    }
  }
}

export function memorySessionPath(name: string): string {
  return joinPath('memory://docs', 'field-logs', name);
}
