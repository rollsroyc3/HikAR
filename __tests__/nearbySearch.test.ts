import { filterNearbyByQuery } from '../src/ar/nearbySearch';

describe('nearby landmark search', () => {
  const items = [{ name: 'Sky Bridge' }, { name: 'Gray\'s Arch' }, { name: 'Creation Falls' }];

  it('returns every landmark when the query is empty', () => {
    expect(filterNearbyByQuery(items, '  ')).toHaveLength(3);
  });

  it('matches landmark names without caring about case', () => {
    expect(filterNearbyByQuery(items, 'arch').map((item) => item.name)).toEqual([
      "Gray's Arch",
    ]);
  });
});
