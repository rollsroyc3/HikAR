import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, loadSettings } from '../src/storage/settings';
import {
  categoriesMissingIcons,
  categoryIconMark,
} from '../src/components/icons/CategoryIcon';
import { ALL_CATEGORIES } from '../src/types';
import { clusterPickerRows, selectClusterPoi } from '../src/ar/clusterPicker';
import {
  EDGE_INDICATOR_BEHIND_RIDGE_OPACITY,
  edgeIndicatorAppearance,
  formatEdgeIndicatorDistance,
} from '../src/ar/edgeIndicators';
import { ProjectedPoi } from '../src/types';

function projected(
  id: string,
  extras: Partial<ProjectedPoi> = {},
): ProjectedPoi {
  return {
    poi: {
      id,
      name: extras.poi?.name ?? id,
      category: extras.poi?.category ?? 'trailhead',
      latitude: 39.08,
      longitude: -84.85,
      notability: 3,
      note: '',
    },
    distanceMeters: extras.distanceMeters ?? 2253,
    bearingDeg: 40,
    pitchDeg: 0,
    elevationMeters: 150,
    elevationDeltaMeters: 0,
    visible: extras.visible ?? true,
    onScreen: true,
    x: 120,
    y: 300,
    signedDeltaDeg: 0,
    edgeSide: null,
    edgeAngleDeg: 0,
    ...extras,
  };
}

describe('In sight default', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('opens fresh installs with behind-ridge landmarks hidden', async () => {
    expect(DEFAULT_SETTINGS.hideBehindRidge).toBe(true);
    expect((await loadSettings()).hideBehindRidge).toBe(true);
  });
});

describe('category icons', () => {
  it('gives every POI category a real icon mark and never a dash', () => {
    expect(categoriesMissingIcons()).toEqual([]);
    for (const category of ALL_CATEGORIES) {
      const mark = categoryIconMark(category);
      expect(mark).toBe(category);
      expect(mark).not.toBe('-');
      expect(mark).not.toBe('−');
    }
  });
});

describe('cluster picker', () => {
  it('lists grouped POIs and returns the tapped row', () => {
    const items = [
      projected('ridge', { visible: false, distanceMeters: 400 }),
      projected('near', { visible: true, distanceMeters: 200 }),
    ];
    const rows = clusterPickerRows(items);
    expect(rows.map((row) => row.id)).toEqual(['near', 'ridge']);
    expect(rows[1].behindRidge).toBe(true);
    expect(selectClusterPoi(items, 'ridge')?.poi.id).toBe('ridge');
    expect(selectClusterPoi(items, 'missing')).toBeNull();
  });
});

describe('compact edge indicators', () => {
  it('formats a short distance and does not use the POI name', () => {
    const label = formatEdgeIndicatorDistance(2253, 'imperial');
    expect(label).toBe('1.4 mi');
    expect(label).not.toContain('Lawrenceburg');
  });

  it('keeps line-of-sight edge pills solid and softens behind-ridge pills', () => {
    expect(edgeIndicatorAppearance(true)).toEqual({
      behindRidge: false,
      opacity: 1,
      borderStyle: 'solid',
    });
    expect(edgeIndicatorAppearance(false)).toEqual({
      behindRidge: true,
      opacity: EDGE_INDICATOR_BEHIND_RIDGE_OPACITY,
      borderStyle: 'dashed',
    });
    expect(EDGE_INDICATOR_BEHIND_RIDGE_OPACITY).toBeCloseTo(0.65);
  });
});
