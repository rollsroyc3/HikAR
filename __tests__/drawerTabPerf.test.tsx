import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { packManager } from '../src/packs/PackManager';
import { nearbyList, defaultEnabledCategories } from '../src/ar/selectPois';
import { FilterSettingsSheet } from '../src/components/sheets/FilterSettingsSheet';
import { DEFAULT_SETTINGS } from '../src/storage/settings';

const pack = packManager.get('red-river-gorge');
const user = { latitude: 37.824828, longitude: -83.618233 };

function renderSheet() {
  const nearby = nearbyList(
    pack.pois,
    user,
    DEFAULT_SETTINGS.maxDistanceMeters,
    defaultEnabledCategories(false),
  );
  let tree: ReactTestRenderer.ReactTestRenderer | undefined;
  ReactTestRenderer.act(() => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <FilterSettingsSheet
          visible
          settings={{ ...DEFAULT_SETTINGS, hasCompletedOnboarding: true }}
          nearby={nearby}
          pois={pack.pois}
          dem={pack.dem}
          user={user}
          liveUser={user}
          userElevationM={340}
          packName={pack.manifest.name}
          packVersion={pack.manifest.version}
          activePackId={pack.manifest.id}
          availablePacks={[
            { id: pack.manifest.id, name: pack.manifest.name, isDevPack: false },
          ]}
          offlinePacks={[pack]}
          offlineRecords={{}}
          onDownloadTopo={() => undefined}
          onRemoveTopo={() => undefined}
          onCancelTopo={() => undefined}
          onChange={() => undefined}
          onClose={() => undefined}
          onSelectPoi={() => undefined}
          onOpenAlign={() => undefined}
          onOpenIntro={() => undefined}
        />
      </SafeAreaProvider>,
    );
  });
  return tree!;
}

function pressTab(tree: ReactTestRenderer.ReactTestRenderer, label: string) {
  const pressable = tree.root.findAll(
    (node) =>
      typeof node.props?.onPress === 'function' &&
      node.findAll((child) => child.props?.children === label).length > 0,
  )[0];
  ReactTestRenderer.act(() => {
    pressable.props.onPress();
  });
}

describe('drawer tab performance guard', () => {
  it('highlights a tab immediately and keeps the content swap well under a second', async () => {
    const tree = renderSheet();
    const highlightStart = Date.now();
    pressTab(tree, 'Settings');
    const highlightMs = Date.now() - highlightStart;
    expect(
      tree.root.findAll((node) => node.props?.children === 'Park packs & offline maps')
        .length,
    ).toBe(0);

    const contentStart = Date.now();
    await ReactTestRenderer.act(async () => {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      });
    });
    const contentMs = Date.now() - contentStart;

    expect(highlightMs).toBeLessThan(100);
    expect(contentMs).toBeLessThan(250);
    expect(
      tree.root.findAll((node) => node.props?.children === 'Park packs & offline maps')
        .length,
    ).toBeGreaterThan(0);
  });
});
