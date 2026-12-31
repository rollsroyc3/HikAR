import AsyncStorage from '@react-native-async-storage/async-storage';
import { ALL_CATEGORIES, PoiCategory, UnitsSystem } from '../types';
import { defaultEnabledCategories } from '../ar/selectPois';
import { MapMode, normalizeMapMode } from '../map/styles';

const SETTINGS_KEY = 'hikar.settings.v1';
const ALIGN_KEY = 'hikar.alignOffset.v1';
const CAR_KEY = 'hikar.carPin.v1';
const OFFLINE_UPDATED_KEY = 'hikar.offlineTopoUpdated.v1';

export interface AppSettings {
  units: UnitsSystem;
  maxDistanceMeters: number;
  enabledCategories: PoiCategory[];
  developerMode: boolean;
  fieldLogs: boolean;
  mockLocation: boolean;
  showDebug: boolean;
  showPackBounds: boolean;
  showSunMoonPath: boolean;
  enableDevPacks: boolean;
  packSelection: 'auto' | string;
  hideBehindRidge: boolean;
  mapMode: MapMode;
  hasCompletedOnboarding: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  units: 'imperial',
  maxDistanceMeters: 12875,
  enabledCategories: Array.from(defaultEnabledCategories(false)),
  developerMode: true,
  fieldLogs: true,
  mockLocation: false,
  showDebug: false,
  showPackBounds: false,
  showSunMoonPath: false,
  enableDevPacks: false,
  packSelection: 'auto',
  hideBehindRidge: true,
  mapMode: 'usgs-topo',
  hasCompletedOnboarding: false,
};

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      enabledCategories: (() => {
        const enabled = (parsed.enabledCategories ?? DEFAULT_SETTINGS.enabledCategories).filter(
          (category): category is PoiCategory => ALL_CATEGORIES.includes(category),
        );
        const previousDefault = ALL_CATEGORIES.filter(
          (category) => category !== 'business' && category !== 'waterfall',
        );
        const looksLikePreviousDefault =
          parsed.enabledCategories != null &&
          previousDefault.every((category) => enabled.includes(category)) &&
          enabled.length === previousDefault.length;
        if (looksLikePreviousDefault) {
          enabled.push('waterfall');
        }
        return enabled;
      })(),
      fieldLogs: parsed.fieldLogs ?? true,
      mockLocation: Boolean(parsed.developerMode && parsed.mockLocation),
      showDebug: Boolean(parsed.developerMode && parsed.showDebug),
      showPackBounds: Boolean(parsed.developerMode && parsed.showPackBounds),
      showSunMoonPath: Boolean(parsed.developerMode && parsed.showSunMoonPath),
      enableDevPacks: Boolean(parsed.developerMode && parsed.enableDevPacks),
      packSelection: parsed.packSelection ?? 'auto',
      mapMode: normalizeMapMode(parsed.mapMode ?? DEFAULT_SETTINGS.mapMode),
      // Installs that already saved settings before onboarding existed should
      // not be blocked; fresh installs have no saved blob and stay false.
      hasCompletedOnboarding:
        typeof parsed.hasCompletedOnboarding === 'boolean'
          ? parsed.hasCompletedOnboarding
          : true,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function loadAlignOffset(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(ALIGN_KEY);
    const value = raw == null ? 0 : Number(raw);
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export async function saveAlignOffset(offsetDeg: number): Promise<void> {
  await AsyncStorage.setItem(ALIGN_KEY, String(offsetDeg));
}

export interface CarPin {
  latitude: number;
  longitude: number;
}

export async function loadCarPin(): Promise<CarPin | null> {
  try {
    const raw = await AsyncStorage.getItem(CAR_KEY);
    return raw ? (JSON.parse(raw) as CarPin) : null;
  } catch {
    return null;
  }
}

export async function saveCarPin(pin: CarPin | null): Promise<void> {
  if (!pin) {
    await AsyncStorage.removeItem(CAR_KEY);
    return;
  }
  await AsyncStorage.setItem(CAR_KEY, JSON.stringify(pin));
}

export async function loadOfflineTopoUpdatedAt(): Promise<Record<string, number>> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_UPDATED_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export async function saveOfflineTopoUpdatedAt(
  packId: string,
  updatedAt: number | null,
): Promise<void> {
  const current = await loadOfflineTopoUpdatedAt();
  if (updatedAt == null) {
    delete current[packId];
  } else {
    current[packId] = updatedAt;
  }
  await AsyncStorage.setItem(OFFLINE_UPDATED_KEY, JSON.stringify(current));
}
