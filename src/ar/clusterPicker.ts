import { ProjectedPoi } from '../types';

export interface ClusterPickerRow {
  id: string;
  name: string;
  category: ProjectedPoi['poi']['category'];
  distanceMeters: number;
  elevationDeltaMeters: number;
  behindRidge: boolean;
  item: ProjectedPoi;
}

export function clusterPickerRows(items: ProjectedPoi[]): ClusterPickerRow[] {
  return [...items]
    .sort(
      (a, b) =>
        Number(a.visible === false) - Number(b.visible === false) ||
        a.distanceMeters - b.distanceMeters ||
        a.poi.name.localeCompare(b.poi.name),
    )
    .map((item) => ({
      id: item.poi.id,
      name: item.poi.name,
      category: item.poi.category,
      distanceMeters: item.distanceMeters,
      elevationDeltaMeters: item.elevationDeltaMeters,
      behindRidge: !item.visible,
      item,
    }));
}

export function selectClusterPoi(
  items: ProjectedPoi[],
  poiId: string,
): ProjectedPoi | null {
  return clusterPickerRows(items).find((row) => row.id === poiId)?.item ?? null;
}
