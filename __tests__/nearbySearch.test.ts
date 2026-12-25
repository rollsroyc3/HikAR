import {
  buildNearbyListModel,
  filterNearbyByQuery,
  nearbyTabCount,
} from '../src/ar/nearbySearch';

describe('nearby landmark search', () => {
  const items = [{ name: 'Sky Bridge' }, { name: "Gray's Arch" }, { name: 'Creation Falls' }];

  it('returns every landmark when the query is empty', () => {
    expect(filterNearbyByQuery(items, '  ')).toHaveLength(3);
  });

  it('matches landmark names without caring about case', () => {
    expect(filterNearbyByQuery(items, 'arch').map((item) => item.name)).toEqual([
      "Gray's Arch",
    ]);
  });
});

describe('nearby in-sight grouping', () => {
  const rows = [
    { name: 'Sky Bridge', behindRidge: false },
    { name: 'Hidden Arch', behindRidge: true },
    { name: 'Creation Falls', behindRidge: false },
    { name: 'Ridge Overlook', behindRidge: true },
  ];

  it('keeps a unified distance-ordered list when behind ridges are included', () => {
    const model = buildNearbyListModel(rows, '', false);
    expect(model.grouped).toBe(false);
    expect(model.unified.map((item) => item.name)).toEqual([
      'Sky Bridge',
      'Hidden Arch',
      'Creation Falls',
      'Ridge Overlook',
    ]);
    expect(model.matchCount).toBe(4);
    expect(model.inSightCount).toBe(2);
    expect(model.behindRidgeCount).toBe(2);
  });

  it('splits in-sight landmarks ahead of a behind-ridge subsection when In sight only is on', () => {
    const model = buildNearbyListModel(rows, '', true);
    expect(model.grouped).toBe(true);
    expect(model.inSight.map((item) => item.name)).toEqual([
      'Sky Bridge',
      'Creation Falls',
    ]);
    expect(model.behindRidge.map((item) => item.name)).toEqual([
      'Hidden Arch',
      'Ridge Overlook',
    ]);
    expect(model.inSightCount).toBe(2);
    expect(model.behindRidgeCount).toBe(2);
    expect(model.matchCount).toBe(4);
  });

  it('still matches behind-ridge landmarks when In sight only is on', () => {
    const model = buildNearbyListModel(rows, 'arch', true);
    expect(model.inSight).toHaveLength(0);
    expect(model.behindRidge.map((item) => item.name)).toEqual(['Hidden Arch']);
    expect(model.matchCount).toBe(1);
    expect(model.behindRidgeCount).toBe(1);
  });

  it('searches both groups and keeps in-sight matches first', () => {
    const mixed = [
      { name: 'Sky Bridge', behindRidge: false },
      { name: 'Bridge Hollow', behindRidge: true },
      { name: 'Creation Falls', behindRidge: false },
    ];
    const model = buildNearbyListModel(mixed, 'bridge', true);
    expect(model.inSight.map((item) => item.name)).toEqual(['Sky Bridge']);
    expect(model.behindRidge.map((item) => item.name)).toEqual(['Bridge Hollow']);
    expect(model.matchCount).toBe(2);
  });

  it('reports an empty match set when nothing nearby fits the query', () => {
    const model = buildNearbyListModel(rows, 'waterfall', true);
    expect(model.matchCount).toBe(0);
    expect(model.inSightCount).toBe(0);
    expect(model.behindRidgeCount).toBe(0);
  });

  it('keeps the Nearby tab badge on the full in-range list', () => {
    expect(nearbyTabCount(rows.length)).toBe(4);
    expect(nearbyTabCount(Number.NaN)).toBe(0);
  });
});
