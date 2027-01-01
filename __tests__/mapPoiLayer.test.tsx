import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { packManager } from '../src/packs/PackManager';
import { defaultEnabledCategories } from '../src/ar/selectPois';
import { OfflineTopoMap } from '../src/components/map/OfflineTopoMap';
import {
  buildMapPoiCollection,
  MAP_POI_SOURCE_ID,
} from '../src/map/mapPoiLayer';
import {
  MAP_POI_IMAGES,
  mapPoiIconImageExpression,
  registeredMapPoiIconIds,
} from '../src/components/map/MapPoiLayer';
import {
  headingDeltaDeg,
  shouldPublishMapHeading,
} from '../src/map/mapHeading';
import { mapRenderStats, resetMapRenderStats } from '../src/perf/mapRenderStats';
import {
  publishOrientation,
  resetOrientationSnapshot,
} from '../src/sensors/orientationStore';
const pack = packManager.get('red-river-gorge');
const user = { latitude: 37.824828, longitude: -83.618233 };
const categories = defaultEnabledCategories(false);

function renderMap() {
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <OfflineTopoMap
          pack={pack}
          user={user}
          headingLive
          pois={pack.pois}
          enabledCategories={categories}
          carPin={null}
          mapMode="usgs-topo"
          onMapModeChange={() => undefined}
          onSelectPoi={() => undefined}
          onDropCar={() => undefined}
          onClearCar={() => undefined}
        />
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

describe('native map POI layer', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetOrientationSnapshot();
    resetMapRenderStats();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('builds one FeatureCollection for the filtered pack POIs', () => {
    const collection = buildMapPoiCollection(pack.pois, categories, pack.pois[0]?.id ?? null);
    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features.length).toBeGreaterThan(1);
    expect(collection.features.length).toBeLessThanOrEqual(pack.pois.length);
    expect(collection.features.every((feature) => feature.geometry.type === 'Point')).toBe(
      true,
    );
    expect(collection.features.filter((feature) => feature.properties.selected)).toHaveLength(1);
    expect(MAP_POI_SOURCE_ID).toBe('hikar-pois');
  });

  it('keeps every default-filter RRG pin even when the user is far from the park', () => {
    const collection = buildMapPoiCollection(pack.pois, categories, null);
    const expected = pack.pois.filter((poi) => categories.has(poi.category));

    expect(pack.pois).toHaveLength(65);
    expect(expected.length).toBeGreaterThanOrEqual(60);
    expect(collection.features).toHaveLength(expected.length);
    expect(collection.features.map((feature) => feature.id).sort()).toEqual(
      expected.map((poi) => poi.id).sort(),
    );
  });

  it('registers every icon name that the symbol layer reads from feature properties', () => {
    const registered = registeredMapPoiIconIds();
    const collection = buildMapPoiCollection(
      pack.pois,
      defaultEnabledCategories(true),
      null,
    );
    expect(mapPoiIconImageExpression()).toEqual(['get', 'icon']);
    expect(registered.sort()).toEqual(Object.keys(MAP_POI_IMAGES).sort());
    for (const feature of collection.features) {
      expect(registered).toContain(feature.properties.icon);
      expect(MAP_POI_IMAGES[feature.properties.icon as keyof typeof MAP_POI_IMAGES]).toBeTruthy();
    }
  });

  it('throttles map heading updates to about 10 Hz and a 1.5 degree step', () => {
    expect(headingDeltaDeg(359, 1)).toBe(2);
    expect(shouldPublishMapHeading(10, 10.4, 200)).toBe(false);
    expect(shouldPublishMapHeading(10, 12, 40)).toBe(false);
    expect(shouldPublishMapHeading(10, 12, 100)).toBe(true);
  });

  it('does not re-render the map or POI layer when heading changes', () => {
    const tree = renderMap();
    expect(mapRenderStats.mapPoiLayer).toBeGreaterThan(0);

    const sources = tree.root.findAll(
      (node) => node.props.id === MAP_POI_SOURCE_ID && node.props.data?.type === 'FeatureCollection',
    );
    expect(sources.length).toBeGreaterThan(0);
    expect(sources[0].props.data.features.length).toBeGreaterThan(1);
    expect(
      sources.every((source) => source.props.data.features === sources[0].props.data.features),
    ).toBe(true);

    resetMapRenderStats();
    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(150);
      publishOrientation({
        headingDeg: 42,
        pitchDeg: 0,
        magneticHeadingDeg: 42,
        accuracy: 'high',
      });
    });

    expect(mapRenderStats.offlineTopoMap).toBe(0);
    expect(mapRenderStats.mapPoiLayer).toBe(0);
    expect(mapRenderStats.mapHeadingCone).toBeGreaterThan(0);

    const relief = tree.root.findAll((node) => node.props.id === 'hillshade');
    expect(relief).toHaveLength(0);

    ReactTestRenderer.act(() => {
      tree.unmount();
    });
  });

  it('mounts fallback relief only when asked, and keeps that source stable across heading updates', () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    ReactTestRenderer.act(() => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 47, left: 0, right: 0, bottom: 34 },
          }}
        >
          <OfflineTopoMap
            pack={pack}
            user={user}
            headingLive
            pois={pack.pois}
            enabledCategories={categories}
            carPin={null}
            mapMode="usgs-topo"
            showReliefFallback
            onMapModeChange={() => undefined}
            onSelectPoi={() => undefined}
            onDropCar={() => undefined}
            onClearCar={() => undefined}
          />
        </SafeAreaProvider>,
      );
    });

    const relief = tree!.root.findAll((node) => node.props.id === 'hillshade');
    expect(relief.length).toBeGreaterThan(0);
    const reliefData = relief[0].props.data;
    expect(reliefData.features.length).toBeLessThanOrEqual(16);

    ReactTestRenderer.act(() => {
      jest.advanceTimersByTime(150);
      publishOrientation({
        headingDeg: 80,
        pitchDeg: 0,
        magneticHeadingDeg: 80,
        accuracy: 'high',
      });
    });

    const reliefAfter = tree!.root.findAll((node) => node.props.id === 'hillshade');
    expect(reliefAfter[0].props.data).toBe(reliefData);

    ReactTestRenderer.act(() => {
      tree!.unmount();
    });
  });
});
