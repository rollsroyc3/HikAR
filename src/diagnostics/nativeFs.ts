import { NativeModules } from 'react-native';
import { LogFileStat, LogFs, joinPath } from './logFs';

interface FieldDiagnosticsNative {
  documentDir(): Promise<string>;
  mkdir(path: string): Promise<boolean>;
  appendText(path: string, text: string): Promise<boolean>;
  writeText(path: string, text: string): Promise<boolean>;
  writeBase64(path: string, base64: string): Promise<boolean>;
  readText(path: string): Promise<string>;
  readBase64(path: string): Promise<string>;
  list(path: string): Promise<string[]>;
  stat(path: string): Promise<LogFileStat>;
  remove(path: string): Promise<boolean>;
  getPowerStatus(): Promise<{
    batteryLevel: number;
    charging: boolean;
    batteryTempC: number;
    thermalStatus: number;
  }>;
  consumeNativeCrash(): Promise<string>;
  consumeMemoryWarning(): Promise<number | null>;
  serveOfflineStyles(
    topoJson: string,
    satelliteJson: string,
  ): Promise<{ topo: string; satellite: string }>;
}

const native = NativeModules.FieldDiagnostics as FieldDiagnosticsNative | undefined;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return (globalThis as typeof globalThis & { btoa: (value: string) => string }).btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (!base64) {
    return new Uint8Array();
  }
  const binary = (globalThis as typeof globalThis & { atob: (value: string) => string }).atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function createNativeFs(): LogFs | null {
  if (!native) {
    return null;
  }
  let cachedDir: string | null = null;
  return {
    documentDir() {
      return cachedDir ?? '';
    },
    async mkdir(path) {
      if (!cachedDir) {
        cachedDir = await native.documentDir();
      }
      await native.mkdir(path);
    },
    async append(path, text) {
      await native.appendText(path, text);
    },
    async write(path, text) {
      await native.writeText(path, text);
    },
    async writeBytes(path, bytes) {
      await native.writeBase64(path, bytesToBase64(bytes));
    },
    async read(path) {
      return native.readText(path);
    },
    async readBytes(path) {
      return base64ToBytes(await native.readBase64(path));
    },
    async list(path) {
      return native.list(path);
    },
    async stat(path) {
      return native.stat(path);
    },
    async remove(path) {
      await native.remove(path);
    },
  };
}

export async function resolveNativeFs(): Promise<LogFs | null> {
  const fs = createNativeFs();
  if (!fs || !native) {
    return null;
  }
  const dir = await native.documentDir();
  return {
    ...fs,
    documentDir: () => dir,
  };
}

export async function readPowerStatus() {
  if (!native) {
    return null;
  }
  return native.getPowerStatus();
}

export async function consumeNativeCrash(): Promise<string> {
  if (!native) {
    return '';
  }
  return native.consumeNativeCrash();
}

export function fieldLogRoot(documentDir: string): string {
  return joinPath(documentDir, 'field-logs');
}
