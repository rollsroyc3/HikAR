import React, { memo, useMemo } from 'react';
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { ParkPack } from '../../types';
import { cachedContours, cachedHillshade } from '../../map/terrainCache';
import {
  MAP_BASEMAP_LAYER_ID,
  RELIEF_CONTOUR_LAYER_ID,
  RELIEF_HILLSHADE_LAYER_ID,
} from '../../map/styles';

interface MapReliefLayersProps {
  pack: ParkPack;
}

/**
 * Fallback DEM relief. Memoized so heading and filter updates on the parent
 * map do not rebuild the hillshade or contour sources.
 */
function MapReliefLayersInner({ pack }: MapReliefLayersProps) {
  const hillshade = useMemo(() => cachedHillshade(pack), [pack]);
  const contours = useMemo(() => cachedContours(pack), [pack]);

  return (
    <>
      <GeoJSONSource id="hillshade" data={hillshade}>
        <Layer
          id={RELIEF_HILLSHADE_LAYER_ID}
          type="fill"
          beforeId={MAP_BASEMAP_LAYER_ID}
          paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.92 }}
        />
      </GeoJSONSource>
      <GeoJSONSource id="contours" data={contours}>
        <Layer
          id={RELIEF_CONTOUR_LAYER_ID}
          type="line"
          beforeId={MAP_BASEMAP_LAYER_ID}
          paint={{ 'line-color': 'rgba(255,255,255,0.28)', 'line-width': 1 }}
        />
      </GeoJSONSource>
    </>
  );
}

export const MapReliefLayers = memo(MapReliefLayersInner);
