# HikAR

Camera-first hiking companion for Red River Gorge. HikAR opens straight into the live viewfinder and overlays nearby arches, overlooks, trailheads, and other landmarks using GPS, a fused compass, and a bundled elevation grid. The Red River Gorge park pack works offline when cell service drops.

## Features

- Live camera viewfinder with 2D AR labels placed by true bearing and terrain pitch
- Magnetic declination correction and Tap-to-Align calibration
- DEM elevation lookup and ridge line-of-sight occlusion
- Offline topo map with category pins, view cone, and Drop Car
- Hiking-first POI pack; restaurants and shops stay on an optional layer
- Multi-park `ParkPack` layout so later parks are data, not a rewrite

## Getting started

```sh
npm install
```

### iOS

```sh
bundle install
cd ios && bundle exec pod install && cd ..
npm run ios
```

### Android

```sh
npm run android
```

## Native rebuild notes

After pulling this branch:

1. `npm install`
2. iOS: `cd ios && bundle exec pod install`
3. Rebuild the native app. Metro reload is not enough after VisionCamera / MapLibre changes.
4. Grant camera and location permissions on first launch.

VisionCamera needs `NSCameraUsageDescription` (iOS) and `CAMERA` (Android). MapLibre needs `$MLRN.post_install(installer)` in the iOS Podfile, which is already wired.

## Offline data

The Red River Gorge pack lives in `src/packs/rrg/`:

- `manifest.json` — bounds, center, magnetic declination
- `pois.json` — curated hiking POIs
- `dem.json` — compact SRTM elevation grid sampled for the gorge
- `map.json` — offline topo config

Regenerate the elevation grid when you have network:

```sh
npm run generate:dem
```

The generator downloads the SRTM tile for N37W084, with USGS 3DEP point queries and a synthetic fallback if that download is unavailable.

## Tests

```sh
npx tsc --noEmit
npm test
```

## Adding another park

1. Create `src/packs/<park-id>/` with the same four files.
2. Register the pack in `PackManager`.
3. Keep POI categories within the shared hiking set.

## Local Aurora test pack

`src/packs/aurora/` is a hidden `aurora-in-test` pack for compass, pitch, Tap-to-Align, and bluff occlusion checks around Aurora, Indiana. Enable Settings → Developer tools → Dev / test packs. With Auto by GPS, HikAR switches to Aurora when the fix is inside 38.95–39.18°N, 85.05–84.78°W.

Regenerate that elevation grid with `npm run generate:aurora-dem`.

## Brand assets

Masters live in `assets/brand/`. Regenerate platform icons and splash images with:

```sh
npm run generate:brand
```

## Device testing

Use a Pixel 9 Pro or an iPhone outdoors in the gorge if possible. Confirm labels sit on the correct ridges, Tap-to-Align corrects compass bias, the map toggle returns to camera, and the app still labels POIs in airplane mode.
