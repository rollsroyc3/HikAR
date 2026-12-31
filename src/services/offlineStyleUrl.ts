import { NativeModules, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { buildMapStyle } from '../map/styles';
import { isOfflineStyleUrl } from './offlineDownloadWatch';

export const OFFLINE_TOPO_STYLE_FILE = 'hikar-offline-usgs-topo.json';
export const OFFLINE_SATELLITE_STYLE_FILE = 'hikar-offline-satellite.json';

interface OfflineStyleNative {
  documentDir(): Promise<string>;
  writeText(path: string, text: string): Promise<boolean>;
  serveOfflineStyles(
    topoJson: string,
    satelliteJson: string,
  ): Promise<{ topo: string; satellite: string }>;
}

const native = NativeModules.FieldDiagnostics as OfflineStyleNative | undefined;

export function fileStyleUrl(pathOrUri: string): string {
  const trimmed = pathOrUri.trim();
  if (trimmed.startsWith('file://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return `file:///${trimmed}`;
}

async function writeAndroidStyleFile(fileName: string, json: string): Promise<string> {
  if (!native) {
    throw new Error('Offline map style storage is unavailable');
  }
  const dir = await native.documentDir();
  const path = `${dir.replace(/\/$/, '')}/${fileName}`;
  await native.writeText(path, json);
  return fileStyleUrl(path);
}

async function writeIosStyleFile(fileName: string, json: string): Promise<string> {
  const file = new File(Paths.document, fileName);
  await file.write(json);
  return fileStyleUrl(file.uri);
}

export async function resolveOfflineStyleUrls(): Promise<{ topo: string; satellite: string }> {
  const topoJson = JSON.stringify(buildMapStyle('usgs-topo'));
  const satelliteJson = JSON.stringify(buildMapStyle('satellite'));

  if (Platform.OS === 'android') {
    await writeAndroidStyleFile(OFFLINE_TOPO_STYLE_FILE, topoJson);
    await writeAndroidStyleFile(OFFLINE_SATELLITE_STYLE_FILE, satelliteJson);
    if (!native?.serveOfflineStyles) {
      throw new Error('Offline map style server is unavailable');
    }
    const served = await native.serveOfflineStyles(topoJson, satelliteJson);
    if (!isOfflineStyleUrl(served.topo) || !isOfflineStyleUrl(served.satellite)) {
      throw new Error('Offline map style URL is invalid');
    }
    return served;
  }

  const topo = await writeIosStyleFile(OFFLINE_TOPO_STYLE_FILE, topoJson);
  const satellite = await writeIosStyleFile(OFFLINE_SATELLITE_STYLE_FILE, satelliteJson);
  if (!isOfflineStyleUrl(topo) || !isOfflineStyleUrl(satellite)) {
    throw new Error('Offline map style URL is invalid');
  }
  return { topo, satellite };
}
