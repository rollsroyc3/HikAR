export interface LogFileStat {
  exists: boolean;
  size: number;
  mtimeMs: number;
}

export interface LogFs {
  documentDir(): string;
  mkdir(path: string): Promise<void>;
  append(path: string, text: string): Promise<void>;
  write(path: string, text: string): Promise<void>;
  writeBytes(path: string, bytes: Uint8Array): Promise<void>;
  read(path: string): Promise<string>;
  readBytes(path: string): Promise<Uint8Array>;
  list(path: string): Promise<string[]>;
  stat(path: string): Promise<LogFileStat>;
  remove(path: string): Promise<void>;
}

export function joinPath(...parts: string[]): string {
  return parts
    .filter(Boolean)
    .join('/')
    .replace(/\/{2,}/g, '/')
    .replace(':/', '://');
}
