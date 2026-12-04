# Climate Map (future implementation)

**Status: built, switched off, not finished.** The map is a future feature. It was started in W5D3 and then paused on
2026-12-03: the team decided to finish the basic features first and bring it back later. Nothing in the app opens it
today. The code stays in the repository, passes its tests, and compiles on iOS and Android.

## What is already done

### API (live, and unused by the app for now)

`GET /api/v1/climate/map-markers` (W5D1) returns one list for the whole map: every place with a complete year, its
`lat` / `lon`, that year's mean temperature (`value`), its difference from its own 1991–2020 mean (`anomaly`), the grid
`resolution`, and a note for states, districts and countries. It reads the database once for all 42 places, is cached for
an hour, and is about 7 KB. Details are in [`../learn/13-compare-and-map-markers.md`](../learn/13-compare-and-map-markers.md).

### App (W5D3)

- **Screen:** `apps/mobile/src/screens/ClimateMapScreen.tsx`, with loading, error and empty states.
- **Markers:** one coloured shape per place showing its signed difference from usual (for example `+0.8` or `−0.9`).
  Colour comes from seven 0.5 °C steps: blue for cooler than usual, a near-white middle, orange and red for warmer. Cities
  are circles; a state, district or country is a rounded square, because each is one representative point and not an
  area. Cities are drawn on top, so a city is never hidden under its state's point.
- **Legend:** the seven steps with labels, the year and baseline the colours are for, what the shapes mean, and the grid
  size the numbers are averaged over.
- **Camera:** fits all 42 places on first open, with **World** and **India** chips to jump between the two views.
- **Pure logic with tests:** `features/map/mapScale.ts` (colour steps, labels, draw order, camera targets).
- **Data:** `features/map/mapService.ts` and `queries.ts` (`useMapMarkersQuery`, kept fresh for an hour).
- **Tests:** `mapScale.test.ts` and `ClimateMapScreen.test.tsx`, using a stand-in for the native map in
  `apps/mobile/__mocks__/react-native-maps.js`.

### Native setup (W5D3)

- `react-native-maps` is a dependency of `apps/mobile`, and the iOS pod is installed (`ios/Podfile.lock`).
- **iOS** uses Apple Maps and needs no key.
- **Android** uses Google Maps. `android/app/build.gradle` fills the manifest's `com.google.android.geo.API_KEY` from the
  Gradle property or environment variable `GOOGLE_MAPS_API_KEY`. The key is never kept in the repo. Without it the app
  still builds and runs, but the Android map is blank. See the "Maps" section of the root `README.md`.
- Both native builds were compiled successfully (iOS Debug for the simulator, Android `assembleDebug`).

## How it is switched off

`apps/mobile/src/config/features.ts` has one flag:

```ts
export const FEATURES = { map: false };
```

While it is `false`:

- (Home no longer has a Map shortcut since the 2026-12-03 redesign; add one to the Home shortcuts if wanted when the map returns),
- the map icon is missing from the Explore header,
- the `ClimateMap` route is not registered, so nothing can navigate to it,
- the screen's code is loaded lazily, so the native map module is not loaded at app start-up.

## What is left to do

This is the plan's W5D4, plus the checks that were not done before the pause.

1. **Marker tap.** Tapping a marker opens a card with the place's name, its value and year, how far it is from its own
   1991–2020 mean, and an "Open details" button that goes to Location Details (the card needs the full `Location`, which
   the markers list does not carry, so fetch it by id with `GET /locations/:id`).
2. **Resolution disclosure on the card.** Say that the value is an average over a 0.5° × 0.625° cell, and, for a state,
   district or country, show its `representativeNote` ("one representative point, not an area average").
3. **A list fallback** for when the map cannot be shown (no Android key, or a blocked map): the same places as a list,
   with the same number and colour, each opening Location Details.
4. **Overlapping places.** Ahmedabad and Gujarat's capital share a grid cell, as do London and the United Kingdom, so
   their markers sit almost on top of each other. Decide whether to offset them, merge them, or rely on tapping.
5. **A first look on a device.** The map has been compiled and unit-tested but has not been seen on a simulator by the
   product owner. Check marker readability, legend size and chip behaviour on iOS, then Android with a real key.
6. **Tests** for the marker card, the fallback list and the open-details action.
7. **Docs.** Write the outcome lines for W5D3 and W5D4 in `FRONTEND_PLAN.md`, and a learning note for the map.

## How to bring it back

1. Set `FEATURES.map` to `true` in `apps/mobile/src/config/features.ts`.
2. Rebuild the native app (`yarn workspace mobile pods`, then `yarn ios` / `yarn android`). A Metro reload is not enough.
3. For Android, add `GOOGLE_MAPS_API_KEY=...` to `~/.gradle/gradle.properties`.
4. Do the items above, then run the mobile tests.

## If the map is dropped instead

Remove the `ClimateMap` route and `features/map/`, `screens/ClimateMapScreen*`, the map tests and fixture, the
`__mocks__/react-native-maps.js` stand-in, and the flag. Then run `yarn workspace mobile remove react-native-maps` and
`yarn workspace mobile pods`, and delete the `google.android.geo.API_KEY` entry from the manifest and the
`manifestPlaceholders` block from `android/app/build.gradle`. The API endpoint can stay or go.

## Risks and notes

- **Map data is coarse.** One number per 0.5° × 0.625° grid cell, one representative point per place, long-term means. It
  is not live weather, and a state marker is not a state average. The legend and the card must keep saying so.
- **Google Maps needs billing enabled** on the Google Cloud project that owns the key.
- **The plan allowed a fallback** (OpenStreetMap tiles or a tappable list) if the map library or key is blocked. The list
  fallback above is the cheapest of those.
