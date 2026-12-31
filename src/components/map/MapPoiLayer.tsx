import React, { memo, useMemo } from 'react';
import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import { LatLon, PoiCategory, PointOfInterest } from '../../types';
import {
  buildMapPoiCollection,
  MAP_POI_SOURCE_ID,
  mapPoiIconId,
} from '../../map/mapPoiLayer';
import { ALL_CATEGORIES } from '../../types';
import { noteMapRender } from '../../perf/mapRenderStats';

const MAP_POI_IMAGES = {
  [mapPoiIconId('arch')]: require('../../../assets/map-poi/arch.png'),
  [mapPoiIconId('overlook')]: require('../../../assets/map-poi/overlook.png'),
  [mapPoiIconId('trailhead')]: require('../../../assets/map-poi/trailhead.png'),
  [mapPoiIconId('campsite')]: require('../../../assets/map-poi/campsite.png'),
  [mapPoiIconId('water')]: require('../../../assets/map-poi/water.png'),
  [mapPoiIconId('waterfall')]: require('../../../assets/map-poi/waterfall.png'),
  [mapPoiIconId('parking')]: require('../../../assets/map-poi/parking.png'),
  [mapPoiIconId('junction')]: require('../../../assets/map-poi/junction.png'),
  [mapPoiIconId('business')]: require('../../../assets/map-poi/business.png'),
};

interface MapPoiLayerProps {
  pois: PointOfInterest[];
  enabledCategories: Set<PoiCategory>;
  selectedPoiId: string | null;
  user: LatLon | null;
  maxDistanceMeters: number | null;
  onSelectPoi: (poi: PointOfInterest) => void;
}

function MapPoiLayerInner({
  pois,
  enabledCategories,
  selectedPoiId,
  user,
  maxDistanceMeters,
  onSelectPoi,
}: MapPoiLayerProps) {
  noteMapRender('mapPoiLayer');
  const collection = useMemo(
    () =>
      buildMapPoiCollection(
        pois,
        enabledCategories,
        selectedPoiId,
        user,
        maxDistanceMeters,
      ),
    [pois, enabledCategories, selectedPoiId, user, maxDistanceMeters],
  );
  const poiById = useMemo(() => {
    const next = new Map<string, PointOfInterest>();
    for (const poi of pois) {
      next.set(poi.id, poi);
    }
    return next;
  }, [pois]);

  return (
    <>
      <Images images={MAP_POI_IMAGES} />
      <GeoJSONSource
        id={MAP_POI_SOURCE_ID}
        data={collection}
        hitbox={{ top: 22, right: 22, bottom: 22, left: 22 }}
        onPress={(event) => {
          event.stopPropagation?.();
          const feature = event.nativeEvent.features?.[0];
          const id = String(feature?.properties?.id ?? feature?.id ?? '');
          const poi = poiById.get(id);
          if (poi) {
            onSelectPoi(poi);
          }
        }}
      >
        <Layer
          id="hikar-poi-halo"
          type="circle"
          filter={['==', ['get', 'selected'], true]}
          paint={{
            'circle-radius': 26,
            'circle-color': 'rgba(240,180,41,0.12)',
            'circle-stroke-color': '#F0B429',
            'circle-stroke-width': 2,
          }}
        />
        <Layer
          id="hikar-poi-pin"
          type="circle"
          paint={{
            'circle-radius': ['case', ['get', 'selected'], 19, 14],
            'circle-color': 'rgba(10,12,10,0.88)',
            'circle-stroke-color': ['case', ['get', 'selected'], '#F0B429', '#ffffff'],
            'circle-stroke-width': ['case', ['get', 'selected'], 3, 2],
          }}
        />
        <Layer
          id="hikar-poi-icon"
          type="symbol"
          layout={{
            'icon-image': ['get', 'icon'],
            'icon-size': ['case', ['get', 'selected'], 0.42, 0.32],
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          }}
        />
      </GeoJSONSource>
    </>
  );
}

export const MapPoiLayer = memo(MapPoiLayerInner);

export function registeredMapPoiIconIds(): string[] {
  return ALL_CATEGORIES.map((category) => mapPoiIconId(category));
}
