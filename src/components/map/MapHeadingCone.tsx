import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { destinationPoint } from '../../geo/haversine';
import { LatLon } from '../../types';
import { shouldPublishMapHeading } from '../../map/mapHeading';
import {
  getOrientationSnapshot,
  subscribeOrientation,
} from '../../sensors/orientationStore';
import { noteMapRender } from '../../perf/mapRenderStats';

interface MapHeadingConeProps {
  user: LatLon | null;
  live: boolean;
  fallbackHeadingDeg: number;
}

function useThrottledMapHeading(live: boolean, fallbackHeadingDeg: number): number {
  const [headingDeg, setHeadingDeg] = useState(
    live ? getOrientationSnapshot().headingDeg : fallbackHeadingDeg,
  );
  const publishedRef = useRef(headingDeg);
  const publishedAtRef = useRef(0);

  useEffect(() => {
    if (!live) {
      publishedRef.current = fallbackHeadingDeg;
      setHeadingDeg(fallbackHeadingDeg);
      return;
    }
    const publish = (nextDeg: number, force = false) => {
      const now = Date.now();
      if (
        !force &&
        !shouldPublishMapHeading(publishedRef.current, nextDeg, now - publishedAtRef.current)
      ) {
        return;
      }
      publishedRef.current = nextDeg;
      publishedAtRef.current = now;
      setHeadingDeg(nextDeg);
    };
    publish(getOrientationSnapshot().headingDeg, true);
    return subscribeOrientation(() => {
      publish(getOrientationSnapshot().headingDeg);
    });
  }, [live, fallbackHeadingDeg]);

  return live ? headingDeg : fallbackHeadingDeg;
}

function MapHeadingConeInner({ user, live, fallbackHeadingDeg }: MapHeadingConeProps) {
  noteMapRender('mapHeadingCone');
  const headingDeg = useThrottledMapHeading(live, fallbackHeadingDeg);
  const viewCone = useMemo(() => {
    if (!user) {
      return null;
    }
    const left = destinationPoint(user, 900, headingDeg - 28);
    const right = destinationPoint(user, 900, headingDeg + 28);
    return {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'Polygon' as const,
            coordinates: [
              [
                [user.longitude, user.latitude],
                [left.longitude, left.latitude],
                [right.longitude, right.latitude],
                [user.longitude, user.latitude],
              ],
            ],
          },
        },
      ],
    };
  }, [user, headingDeg]);

  if (!viewCone) {
    return null;
  }

  return (
    <GeoJSONSource id="view-cone" data={viewCone}>
      <Layer
        id="view-cone-fill"
        type="fill"
        paint={{ 'fill-color': '#F0B429', 'fill-opacity': 0.22 }}
      />
    </GeoJSONSource>
  );
}

export const MapHeadingCone = memo(MapHeadingConeInner);
