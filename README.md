# HikAR

Camera-first, offline AR landmark viewfinder for Red River Gorge. HikAR opens straight into a live VisionCamera feed and draws a 2D HUD of nearby arches, waterfalls, overlooks, trailheads, and other landmarks from GPS, a fused compass, and a bundled elevation grid.

## Overview and core features

- Live rear-camera viewfinder with 2D labels placed by true bearing and terrain pitch. Opening Filters, a POI sheet, a cluster sheet, or the intro pauses both the camera and the compass/AR overlay; Tap-to-Align stays live.
- One-Euro smoothing on heading, pitch, and screen position to keep labels steady
- 2D decluttering, edge indicators, and a `+1` / `+N` cluster picker for crowded bearings. Elevation deltas use a compact rising or falling slope icon instead of `vs. you` text.
- **In sight** / **All nearby** terrain visibility: fresh installs show direct line-of-sight landmarks; All nearby also shows behind-ridge markers
- Magnetic declination correction and Tap-to-Align compass calibration
- First-run intro, then Camera and Location permission prompts
- Three-tab Filters drawer: **Filters**, **Nearby**, and **Settings**. The drawer keeps a steady height while you search. With **In sight only**, Nearby lists line-of-sight landmarks first, then a muted **Behind ridges** group so a name search still finds occluded landmarks.
- MapLibre map with Offline, Topo, and Satellite modes
- Per-pack offline USGS USTopo caching for zoom 10–15, with a ~0.03° buffer around the pack
- Drop Car pin, saved on device
- Android Back closes the top sheet, map selection, or map view before leaving the app

## Park packs and data

Each park is a `ParkPack`: `manifest.json`, `pois.json`, `dem.json`, and `map.json`.

### Red River Gorge

The bundled pack lives in `src/packs/rrg/`:

- `manifest.json` — bounds, center, and magnetic declination (−6.5°)
- `pois.json` — 65 curated landmarks, including arches, waterfalls, overlooks, trailheads, parking, junctions, campsites, and water
- `dem.json` — compact SRTM elevation grid for the gorge
- `map.json` — offline map config

Business landmarks stay hidden until the Business category is enabled.

Regenerate the elevation grid when you have network:

```sh
npm run generate:dem
```

### Aurora, Indiana test pack

`src/packs/aurora/` is the hidden `aurora-in-test` pack for local compass, pitch, Tap-to-Align, and bluff checks. Enable Settings → Developer tools → Dev / test packs. With Auto by GPS, HikAR switches to Aurora inside 38.95–39.18°N, 85.05–84.78°W.

Developer tools also include mock location, the debug overlay, and **Show pack bounds**, which draws the active pack box and the padded offline-topo buffer on the map.

Regenerate the Aurora elevation grid with:

```sh
npm run generate:aurora-dem
```

## Project layout

- `src/ar` — landmark projection, decluttering, clusters, edge indicators, nearby search, and filter counts
- `src/geo` — bearing, pitch, DEM lookup, line of sight, and compass math
- `src/map` — MapLibre styles, offline topo bounds, and map HUD layout
- `src/packs` — ParkPack loading and the bundled RRG / Aurora packs
- `src/sensors` — location, orientation, and permission hooks
- `src/services` — offline topo download and cache state
- `src/components` — camera HUD, map, sheets, and icons
- `assets/brand` — app icon, emblem, and splash masters

## Local development

```sh
npm install
npm start
```

`npm start` launches Metro (`react-native start`).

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

After native dependency changes, rebuild the app. A Metro reload is not enough for VisionCamera or MapLibre.

## Testing

```sh
npx tsc --noEmit
npm test
```

`npm run typecheck` runs the same TypeScript check. `npm run lint` runs ESLint.

## Android release build

Build a standalone `arm64-v8a` release APK:

```sh
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

The APK is written under `android/app/build/outputs/apk/release/`.

## Adding another park

1. Create `src/packs/<park-id>/` with the same four files.
2. Register the pack in `PackManager`.
3. Keep POI categories within the shared set: arch, overlook, trailhead, campsite, water, waterfall, parking, junction, and business.

## Brand assets

Masters live in `assets/brand/`. Regenerate platform icons and splash images with:

```sh
npm run generate:brand
```

## Device testing

Use a Pixel 9 Pro or an iPhone outdoors if possible. Confirm labels sit on the correct ridges, Tap-to-Align corrects compass bias, **In sight** hides behind-ridge landmarks, the map toggle returns to camera, and the app still labels POIs in airplane mode.
