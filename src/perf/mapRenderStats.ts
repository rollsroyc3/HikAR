export const mapRenderStats = {
  offlineTopoMap: 0,
  mapPoiLayer: 0,
  mapHeadingCone: 0,
};

export function resetMapRenderStats(): void {
  mapRenderStats.offlineTopoMap = 0;
  mapRenderStats.mapPoiLayer = 0;
  mapRenderStats.mapHeadingCone = 0;
}

export function noteMapRender(key: keyof typeof mapRenderStats): void {
  mapRenderStats[key] += 1;
}
