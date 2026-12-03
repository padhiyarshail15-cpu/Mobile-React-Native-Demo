# ClimateLens AI — Frontend Plan (`apps/mobile`)

Companion: [OVERVIEW_PLAN.md](./OVERVIEW_PLAN.md) · [BACKEND_PLAN.md](./BACKEND_PLAN.md)
Budget: 2.5 h per working day. Dates: Tue 17 Nov 2026 → Mon 11 Jan 2027.

## 1. Baseline (existing repo)

- React Native 0.88.1, React 19.3, TypeScript 6, `react-native-config`, Jest, Fastlane + Jenkins + Firebase distribution.
- Only `App.tsx`, `AppContainer.tsx`, `HomeScreen.tsx`, `config/env.ts` exist. **No** navigation, state, HTTP client, icons, charts, or maps yet.
- Shared UI package `packages/ui` has only `Button`.

## 2. Frontend stack

| Concern       | Choice                                                                                                              | Note                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Navigation    | `@react-navigation/native`, `bottom-tabs`, `native-stack`, `react-native-screens`, `react-native-safe-area-context` |                                                                                            |
| HTTP          | `axios` (transport only)                                                                                            | baseURL from Config, 60 s timeout (Render cold start), error mapper; **no retry here**     |
| Server state  | `@tanstack/react-query` v5 (**all API calls go through it**)                                                        | cache, dedupe, loading/error, retry; installed in `apps/mobile` only (see 2a)              |
| Client state  | `zustand`                                                                                                           | stores: location, comparison, assistant. Never holds server responses                      |
| Validation    | **None in the app.** Zod is backend-only; types come from `packages/shared` (types only)                            | Axios `errorMapper` guards non-2xx, non-JSON and missing `data` envelope                   |
| Local storage | `@react-native-async-storage/async-storage` + Zustand `persist`                                                     | settings, saved/recent locations, chat history, completed actions                          |
| Geolocation   | `@react-native-community/geolocation` (permissions via Info.plist / AndroidManifest)                                | W2D4; deny = graceful                                                                      |
| Icons         | `lucide-react-native` + `react-native-svg`                                                                          | outline/filled per design                                                                  |
| Charts        | spike W4D2: `react-native-gifted-charts` (+`react-native-svg`)                                                      | fallback: custom SVG line chart                                                            |
| Map           | `react-native-maps`                                                                                                 | Google key (Android); fallback `UrlTile`/list                                              |
| Config        | existing `react-native-config` → `API_BASE_URL`                                                                     | Android emulator = `http://10.0.2.2:4000/api/v1`; iOS sim = `http://localhost:4000/api/v1` |
| Tests         | Jest + React Native Testing Library                                                                                 | each feature ships with tests                                                              |

### 2a. API access rules (React Query)

Every call from the app to the API goes through React Query. Screens call hooks and never import Axios.

- **Roles:** Axios `httpClient` = transport (baseURL, timeout, error mapper incl. "server waking up"). React Query = server state (cache, dedupe, loading/error, retry, refetch). Zustand = client state (selected location, recents, settings, comparison, chat). Zod is **backend-only**: the app has no `zod` dependency and does no runtime response parsing. The `errorMapper` turns non-2xx, non-JSON (e.g. a Render proxy HTML page) and missing-envelope responses into a typed `ApiError`, which React Query surfaces as the query error. Revisit Zod parsing in the app only if contract drift causes real bugs (climate summary first).
- **Where it lives:** install `@tanstack/react-query` in `apps/mobile` **only**. The monorepo has separate React copies per workspace (`.yarnrc.yml`), so hooks must not live in `packages/ui` or `packages/shared`.
- **Retry in one place:** React Query `retry: 1` for network/5xx, none for 4xx. Do not also retry in Axios.
- **Query keys** come from one factory (`src/api/queryKeys.ts`): `['locations','search',{q,type,region}]`, `['locations','popular']`, `['locations','nearest',{lat,lon}]`, `['locations','detail',id]`, `['climate','summary',locationId]`, `['climate','indicators',locationId]`, `['climate','timeseries',{locationId,variable,from,to,granularity}]`.
- **Defaults:** `staleTime` 5 min for locations, 24 h for climate (long-term means, not live weather); `gcTime` 30 min; no refetch on window focus. No persisted query cache in the MVP (Zustand `persist` covers recents and selection); revisit in Week 8.
- **Mutations:** only `POST /climate/compare` and `POST /assistant/ask` use `useMutation` (compare may be a `useQuery` since it is idempotent; decide in Week 5). Assistant answers are not cached.
- **Hooks:** per feature in `features/<x>/queries.ts` (`useLocationSearchQuery`, `usePopularLocationsQuery`, `useNearestLocationQuery`, `useClimateSummaryQuery`, `useTimeseriesQuery`, ...).
- **Tests:** a `renderWithProviders` helper creates a fresh `QueryClient` per test (`retry: false`, `gcTime: 0`) and the service functions are mocked. Keep using `findByText` for async UI.

## 3. Folder structure

```
apps/mobile/src/
  app/            App.tsx, AppContainer.tsx (providers)
  navigation/     RootNavigator, TabNavigator, types
  features/
    dashboard/ locations/ climate-history/ comparison/ climate-map/ climate-ai/ academy/ actions/
      (screens/, components/, queries.ts (React Query hooks), service.ts (Axios calls + envelope check), store/)
  api/            httpClient.ts, errorMapper.ts, queryClient.ts, queryKeys.ts
  test-utils/     renderWithProviders (test helper; keeps testing-library out of src/api)
  hooks/          shared hooks (useDebouncedValue)
  components/     app-specific shared pieces (SourceBadge, DataTypeTag, ResolutionNote, StateViews)
  services/       httpClient.ts, errorMapper.ts
  theme/          colors, typography, spacing (tokens from design images)
  types/
packages/ui       Button, Card, Header, Text, Chip, EmptyState/ErrorState/LoadingState
packages/shared   TypeScript types for API payloads (types only: no Zod, no React, no runtime deps)
```

(Smart Waste is **out of scope**; leave no code for it.)

## 4. Screen inventory (from the 9 mockups in `docs/climatelens/design/`)

Tabs (final, 4): **Home · Explore · AI · Profile**. Learn (Academy), Compare, Map, History are reached from Home quick actions, Explore and Location Details.
Best reference mockups: `1000524102` (location details/history/metric/unavailable + design system), `1000524101` (explore/filter/no results), `1000524103` (temperature/rainfall/AI/loading/empty/error), `1000524100` (all main screens), `1000524109/111` (full flow).

| #   | Screen                                                      | Reached from       | Feature    | Phase     | Notes / deviations from mockup                                                                                                                                                             |
| --- | ----------------------------------------------------------- | ------------------ | ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Home                                                        | Tab                | dashboard  | W1D4/W3D4 | **No live weather/AQI.** Climate card (annual mean, anomaly vs 1991–2020), humidity/rain/solar tiles, Climate Insight, quick actions (Location Details, History, Compare, Ask AI), recents |
| 2   | Explore                                                     | Tab                | locations  | W2D3      | Search, filter sheet (All/City/District/State/Country + region), Popular (not Trending), Recents, no-results; no "At Risk"; no mic                                                         |
| 3   | Select Location                                             | Home header        | locations  | W2D4      | Nearby (GPS), Popular, search; "Selected" badge                                                                                                                                            |
| 4   | Location Details                                            | Explore            | climate    | W3D4      | Tabs **Overview · History · Metrics** (no Projection), save (heart), share (RN Share)                                                                                                      |
| 5   | Climate History                                             | Details tab / Home | history    | W4D2–D3   | Temp / Rainfall / Humidity / Solar; Monthly-Yearly; 1Y 5Y 10Y All Custom; baseline line; key takeaway                                                                                      |
| 6   | Metric Details                                              | History            | history    | W4D4      | Expandable cards, min/max/range, Data Source (NASA POWER), last updated                                                                                                                    |
| 7   | Data Not Available                                          | any data screen    | states     | W1D3      | "Try a different date range / Choose another location"                                                                                                                                     |
| 8   | Compare Locations                                           | Home / Explore     | comparison | W5D2      | Two pickers, Temp/Rainfall/Humidity (**no AQI**), overlay chart, summary from API (deterministic text), incompatibility reasons                                                            |
| 9   | Climate Map                                                 | Home / Explore     | map        | W5D3–D4   | **Deferred (switched off 2026-12-03; see `future/climate-map.md`).** Colour-coded temperature markers + legend; marker → map detail card → Location Details                                |
| 10  | Ask Climate AI                                              | Tab                | assistant  | W6D3–D4   | Suggested questions, chat, source chip, limitations, thumbs up/down (local only), history local; no mic                                                                                    |
| 11  | Learn (Academy)                                             | Home quick action  | academy    | W7D2      | Search, categories Basics/Impacts/Solutions/Policy, featured, list                                                                                                                         |
| 12  | Article Detail                                              | Learn              | academy    | W7D2      | Read time, key takeaways, sources                                                                                                                                                          |
| 13  | Take Action list + detail                                   | Learn / Profile    | actions    | W7D3      | At Home / Travel / Food / Work-School; local "Mark as done"; no quantified savings unless sourced; no "See Your Impact"                                                                    |
| 14  | Profile                                                     | Tab                | profile    | W7D4      | Saved locations, chat history, my actions, preferences, about; **device-only, no email/sign-in**                                                                                           |
| 15  | Settings / Preferences                                      | Profile            | settings   | W7D4      | Temp °C/°F, distance km/mi, data sources, privacy/terms; no language/notifications                                                                                                         |
| 16  | Splash                                                      | launch             | onboarding | **W8D2**  | Created in Week 8                                                                                                                                                                          |
| 17  | Onboarding ×3 + Location permission + Preferences + All set | first run          | onboarding | **W8D2**  | No notification screen; first-run gate. Until W8 app opens straight to Home with default location                                                                                          |
| 18  | Loading / No data / Error                                   | all                | states     | W1D3      | Shared components with SVG illustrations                                                                                                                                                   |

### Design tokens (from `1000524102`)

Primary `#0B6B4F` · Secondary `#14B8A6` · Accent `#3B82F6` · Surface `#E8F7F1` · Background `#F8FAFC` · Text `#111827` · Card `#FFFFFF`. Inter (fallback SF Pro/Roboto): Title 24/28 semibold, Heading 18/24 semibold, Body 14/20 regular, Caption 12/16 regular. Rounded cards (~16), soft shadow, outline icons (filled when active). Icons: `lucide-react-native` (needs `react-native-svg`, already required by charts).
Metric colours: temperature red/orange, precipitation blue, solar amber, humidity teal.

### Local persisted state (Zustand + AsyncStorage)

`settings` (units, onboardingDone), `locations` (selected, saved, recent), `assistant` (chat history), `actions` (completed ids).

### Assets (I create, SVG)

App icon, splash, 3 onboarding illustrations, empty/error/loading illustrations, gradient+skyline header placeholders for cities/articles (swap for real photos later). Located in `apps/mobile/src/assets/`.

## 5. Climate-integrity UI rules (every data screen)

Shared `SourceBadge`/`DataTypeTag`/`ResolutionNote` components must show: source name (+URL), variable, unit, data type (**Reanalysis** only in MVP), period + baseline, spatial resolution (~50 km), retrieval date, limitations. Unavailable data → explicit "Unavailable" state, never a zero or placeholder. Mock data is only ever shown with a visible **"SAMPLE DATA"** banner and removed by W3D4.

## 6. Day-by-day (FE days only, 2.5 h each)

### Week 1 — Foundation

- **W1D1 Tue 17 Nov** — Verify `yarn ios` / `yarn android` build, Pods, JDK; install navigation deps; dynamic (component-based) React Navigation: root native-stack → 4-tab bottom navigator (Home, Explore, AI, Profile); first tab = Home placeholder; remove debug `console.log` in HomeScreen. _Done when:_ app launches on both platforms, tabs switch, Home placeholder shows. Commit as soon as it runs.
- **W1D3 Thu 19 Nov** — Theme tokens + Inter font from mockup `1000524102`; `Text`, `Button` (primary/secondary), `Card`, `Chip`, `Header`, tab bar with lucide icons, `LoadingState/ErrorState/EmptyState/DataUnavailable` in `packages/ui`; tests. _Done except two items that were **deferred** because they need native changes: the **Inter font** and the **Lucide icons / tab bar icons** (the tab bar still shows the default placeholder icons). Both are now scheduled in the "Icons and font slot" before W3D4._
- **W1D4 Fri 20 Nov** — Home dashboard shell: climate card, metric tiles, Climate Insight, quick actions, SAMPLE DATA banner, three states; Jest tests; README commands. (App opens directly on Home with a default location; onboarding comes in W8.)
- **W1D5 Mon 23 Nov** — (buffer) fix platform issues, commit; update README.

### Week 2 — Locations

- **W2D3 Thu 26 Nov** — Install `@tanstack/react-query` (mobile only); `queryClient` + `QueryClientProvider` in `AppContainer`, `queryKeys`, `renderWithProviders`. `httpClient` (baseURL from Config, timeout, error mapper incl. "server waking up"; retry owned by React Query), persisted Zustand stores (settings, locations/recents), Explore screen via `useQuery`: debounced search (`enabled` when `q.length >= 2`, `placeholderData: keepPreviousData`), type-filter sheet, Popular, Recents, no-results/error states. Refactor `useHomeClimate` to `useQuery` (still sample data until W3D4) and keep Home states/tests green. _Done (verified on the iOS simulator against the local API). Deviations: the settings store is deferred until a screen reads it (Profile, W7/W8); the filter sheet is type-only because region options need a `GET /locations/regions` endpoint; tapping a result only adds it to Recents until W2D4 adds selection; Android not run yet._
- **W2D4 Fri 27 Nov** — Select Location flow + selected-location header (name, level, resolution note), "Use my location" (`useNearestLocationQuery`, enabled only after permission + coords → `/locations/nearest`, "not supported" message), location detail query, persist selection in Zustand, tests (valid, empty, ambiguous, network failure, permission denied). _Done (verified on the iOS simulator: success, out of range, permission denied; Android compiles). Deviations: "Use my location" uses `queryOptions` + `queryClient.fetchQuery` from the button press instead of a mounted `useNearestLocationQuery` (a one-shot lookup, still cached and retried by React Query); the location detail query moves to W3D4 where Location Details is built; Home's numbers are still sample data and the banner now says they are the same for every place; coordinates are rounded to ~1 km on the device and redacted from API logs. Android has not been run on an emulator (none is installed)._
- **W2D5 Mon 30 Nov** — (buffer) test against deployed Render API on both platforms. _Render API is live at `https://climatelens-api-3u72.onrender.com`. `API_URL` in `apps/mobile/.env.production` now points at it. An iOS dev build pointed at it showed the Popular list from the deployed API (no local API running). Android not run (no emulator). To try a dev build against Render: set `API_URL` in `apps/mobile/.env.development` temporarily and rebuild, because `react-native-config` reads values at build time; change it back afterwards._

### Week 3 — First real dataset

- **Icons and font slot (FE, one session, after W3D3 and before W3D4)** — Closes the two items deferred from W1D3.
  1. **Lucide icons:** install `lucide-react-native` + `react-native-svg` in `apps/mobile` only; `pod install`; icons (outline, filled when active) for the four tabs and the Home quick-action chips; an `Icon` wrapper in `packages/ui` that takes the icon component as a prop (so `packages/ui` does not import the SVG library and the two-React rule is kept). `react-native-svg` is also what W4D2's charts need, so this doubles as the early compatibility check on RN 0.88 (new architecture).
  2. **Inter font:** add Inter (SIL Open Font License) Regular and SemiBold, link on iOS (`UIAppFonts`) and Android (`assets/fonts`), change `typography` tokens from `fontWeight` to named families (`Inter-Regular`, `Inter-SemiBold`; Android ignores `fontWeight` for custom fonts), fall back to the system font.
  3. Tests for the icon wrapper and tokens; run on iOS; compile Android (run it once an emulator exists). Commit each part as soon as it runs.
     _Done when:_ the tab bar and quick actions show Lucide icons, text renders in Inter on iOS, Android compiles, and `yarn workspace mobile test` and `@repo/ui` tests pass. If `react-native-svg` fails on RN 0.88, stop and record it as a risk for W4D2 (the chart fallback is already planned). _Done 2026-11-27 (verified on the iOS simulator; Android compiled, not run). Built: `lucide-react-native` 1.81 + `react-native-svg` 15.16 in `apps/mobile` only; `Icon` wrapper in `packages/ui` (icon component passed as a prop, hidden from screen readers, tinted fill when active); `Chip` takes an optional `icon`; tab bar (House, Compass, MessageCircle, User) and quick actions (BookOpen, MapPin, ChartLine, GitCompareArrows, MessageCircle) use them; Inter Regular and SemiBold linked with `react-native-asset` (`react-native.config.js`, `UIAppFonts`, `android/app/src/main/assets/fonts`), `typography` tokens now use `fontFamily` via a new `fonts` token. Result: `react-native-svg` builds and renders on RN 0.88 with the new architecture on iOS and compiles on Android, so the W4D2 chart risk is lower (the charts themselves are still unspiked). Deviations: Lucide has no `History` icon in this version, so History uses `ChartLine`; Jest loads Lucide from its CommonJS build because it does not transform `.mjs`; the Inter licence is kept in `assets/licenses/`, outside the linked folder._
- **W3D4 Fri 4 Dec** — Replace mock with `useClimateSummaryQuery` / `useClimateIndicatorsQuery` (`/climate/summary` + `/indicators`) on Home and Location Details (Overview · History · Metrics tabs): metric cards (annual mean temp, anomaly vs 1991–2020, annual rainfall, humidity, wind, solar), server-provided insight text, SourceBadge panel, loading/error/unavailable states; remove SAMPLE DATA. _Done 2026-11-30 (verified on the iOS simulator against the local API; unit tests with real API responses as fixtures). Built: `features/climate/` (types mirroring the API, `climateService`, `useClimateSummaryQuery` / `useClimateIndicatorsQuery`, `format.ts` with half-up rounding and a real minus sign, `present.ts`, `ClimateCard`, `VariableTile`, `SourceBadge`, Overview/History/Metrics tabs); Home reads `/climate/summary` for the selected place and the sample files and banner are deleted; new `LocationDetails` stack screen opened from the Home "Location details" chip. Decisions: with no place selected Home shows a "Choose a location" empty state instead of a default place (no number is ever shown for a place the user did not pick); each tile names its own period because solar ends months before the weather variables; wind and solar anomalies use two digits because one would round them to 0.0; the footer adds a solar line because solar is satellite-derived on a 1° grid. Deferred: charts (Week 4). Save (heart) and share were added the same day: the heart bookmarks a place on the device (`savedStore`, persisted Zustand, whole `Location` stored) and Home lists saved places as chips that select a place; Share opens the system share sheet (`Share.share`) with the server insight sentence plus the data source, and stays off until the numbers load. New shared `IconButton` in `packages/ui`; the `LocationDetails` route now takes the whole `location` instead of `locationId`, so the screen shows the name at once and can save it. The Profile screen (W7D4) should list the same saved places._
- **W3D5 Mon 7 Dec** — (buffer) compare on-screen numbers with provider values; fix units/rounding. _Done 2026-11-30 (early). Units match NASA on all three places (°C, mm from mm/day × days, %, m/s, kWh/m²/day from kW-hr/m²/day). The check showed double rounding (API 2 decimals, then the app) made some numbers show the wrong digit; the API now sends six decimals and the app is the only place that rounds. Fixtures re-captured; a Metrics test pins the wind baseline (3.54525 → "3.5 m/s")._

### Week 4 — History

- **W4D2 Wed 9 Dec** — Chart library spike on RN 0.88 (both platforms); History screen skeleton + `useTimeseriesQuery` (keyed by variable/range/granularity; `keepPreviousData` so period chips don't flash a loader).
  - _Outcome:_ `react-native-gifted-charts` (+ `tslib`) added; `useTimeseriesQuery` and a yearly chart per available variable on the History tab. Gaps break the line instead of dropping to zero. The chart measures its own width and reserves room for the y-axis. Only every fifth year is labelled; the first and last labels are aligned inside the plot so they are not clipped. Checked on the iOS simulator.
- **W4D3 Thu 10 Dec** — Charts for temperature, rainfall, humidity, solar; Monthly/Yearly toggle; period chips (1Y, 5Y, 10Y, All, Custom); axis units; baseline line; key takeaway card.
  - _Outcome:_ Monthly is the 1Y chip and shows the latest 12 months, ending at the newest month with data (the app asks for last year and this year and trims). 5Y, 10Y, All and Custom (From/To year, validated before any request) are yearly. Yearly charts draw the 1991–2020 baseline as a dashed line; monthly has none, because the API gives one annual baseline. The key takeaway (highest, lowest, latest vs baseline) is worked out in the app, with no API change. Temperature, humidity and wind zoom the y-axis to their range; rain and solar start at zero. A baseline above the data no longer falls off the chart, and the first and last year labels no longer overlap their neighbours. Checked on the iOS simulator.
- **W4D4 Fri 11 Dec** — Metric Details screen (expandable cards, min/max/range, Data Source section with NASA POWER link, last updated), "Data not available" state, gaps for missing years, tests (ranges, units, mapping).
  - _Outcome:_ New **Metric Details** stack screen, opened from a button on the History tab (the Metrics tab is unchanged). One expandable card per variable, the first available one open: last complete year (average, or total for rain) with its difference from 1991–2020, min / max / range across all years with the years they happened, a one-line sentence, and what the unit means. A closed card asks the API for nothing. Below the cards: a Data source section (NASA POWER, the variables it covers, documentation link) and the last update date. A variable without data explains why; if none has data the shared "Data not available" state offers "Choose another location". Also closed the D3 gap: **monthly charts now draw a seasonal dashed baseline** (each month against the same calendar month of 1991–2020), and the takeaway says "Latest Oct 2026 is +X vs the 1991–2020 Oct average". This needed one API change, see `BACKEND_PLAN.md`.
- **W4D5 Mon 14 Dec** — (buffer) polish; M3 check.
  - _Outcome:_ **M3 met** (done early, 2026-12-02). The audit against "charts with units / period / provenance" found three gaps and fixed them: each History chart now has a heading with its unit (Yearly average (°C), Monthly total (mm)), a note that explains a missing stretch of line (a partial or empty year or month), and a source line (NASA POWER, data kind and, for yearly charts, the months really used; monthly charts name their own window). The mobile suite also got steadier: the History tests wait for all five charts and the screen test file has a longer timeout, because five charts render slowly on a cold Jest cache. Verified on the iOS simulator and on a production build against the deployed API: `/climate/timeseries` answers on Render with `baseline.monthly`. **Deploy note:** Render builds the branch its blueprint was created from, so the W4 commits only went live after the branch was merged into `main`.
  - _Week 4 summary:_ `/climate/timeseries` (W4D1, plus per-month baselines in W4D4); History charts with Monthly/Yearly, 1Y/5Y/10Y/All/Custom, dashed baseline, key takeaway and a zoomed axis for temperature, humidity and wind (W4D2–D3); Metric Details screen (W4D4); units, gaps and source on every chart (W4D5). API tests 248, mobile tests 242.

### Week 5 — Comparison & map

- **W5D2 Wed 16 Dec** — Compare screen: pick 2 locations, cards + overlay chart, show incompatibility reasons from API (never force a comparison). Compare uses `useMutation` (or `useQuery`; decide here).
  - _Outcome:_ **Compare screen** built (`useQuery`, decided: it only reads, so it is cached by its inputs and retried like any read; nothing is sent until both places are chosen). Two place slots with VS; tapping one opens a bottom sheet (search, saved places first, Popular) that leaves out the other slot's place. Variable chips (Temperature, Rain, Humidity) and 5Y / 10Y / All chips. The result shows an overlay chart of both places (the History chart gained an optional second series; the axis fits both), a card per place for the latest common year against its own 1991–2020 baseline, the server's takeaway, a "Good to know" list of disclosed differences (representative point, kinds of place, one shared grid cell), a gap note, the source and the grid size. A `422` lists the server's reasons with no retry (the comparison is never forced); the last answer stays on screen, marked "Updating…", while a new one loads. Entry points: the Home quick action Compare and a compare icon on Location Details, each starting from that place. Added `apiPost`. Checked on the iOS simulator. See `learn/14-compare-screen.md`.
- **W5D3 Thu 17 Dec** — Map: install, iOS pods, Android API key, colour-coded annual-mean-temperature markers + legend (no heatmap).
  - _Outcome:_ **Built, then switched off (2026-12-03): deferred until the basic features are done.** `react-native-maps` installed and compiled on iOS and Android (the Android Google key comes from `GOOGLE_MAPS_API_KEY`, never the repo); a map screen with coloured signed-difference markers (7 steps; circles for cities, rounded squares for states, districts and countries), a legend, and World / India camera chips; tests. The `FEATURES.map` flag in `config/features.ts` is `false`, so there is no entry point or route, and the map code loads lazily. See `future/climate-map.md`.
- **W5D4 Fri 18 Dec** — Marker → location detail, resolution disclosure, tests; fallback list if map blocked.
  - _Outcome:_ **Deferred with the map.** Not started: the marker tap card, the resolution disclosure on it, and the list fallback are listed in `future/climate-map.md`.
- **W5D5 Mon 21 Dec** — (buffer) M4 check. _M4 now covers the comparison only; the map is out of scope until it is brought back._
  - _Outcome:_ **M4 met for the comparison** (done early, 2026-12-03), checked against the local API; the production check is the one open item because the W5D1 endpoints are not deployed yet (see below). The check recomputed 210 comparison rows (7 pairs across cities, a state, a district and countries on three continents, × temperature, rainfall and humidity) against the separate `/timeseries` and `/summary` answers: every value, difference, latest-year summary, baseline and anomaly agreed; swapping the two places swapped the values and negated every difference; the current year was always a gap. One surprising number was traced to the source: São Paulo's 2025 rainfall is 755 mm against a 1,464 mm average, and NASA POWER's own monthly values give 754.7 mm, so it is a real (very dry) year, not an ingest error. Buffer fix: Home's **History** quick action was still disabled with "Coming in Week 4"; it now opens Location Details on the History tab (`initialTab` route param), so only Learn (Week 7) remains disabled. The unit and gap notes, source line and disclosures from M3 carry over to Compare.
  - _Open item:_ `POST /climate/compare` and `GET /climate/map-markers` answer "not found" on Render until the branch is merged into `main` and redeployed. After that, run the production app once on Compare (Ahmedabad vs Mumbai, then Ahmedabad vs Gujarat for the shared-grid-cell note).
  - _Week 5 summary:_ `/compare` with compatibility refusals and disclosed differences (W5D1); the Compare screen with place picker, overlay chart, takeaway and `422` reasons (W5D2); the Climate Map built and then switched off, kept as a future feature (W5D3, see `future/climate-map.md`). API tests 298, mobile tests 328.

### Week 6 — Ask Climate AI

- **W6D3 Thu 24 Dec** — Chat UI (message list, input, typing/loading, error + retry), `assistantStore` (chat history only); each question is a `useMutation` and answers are not cached.
- **W6D4 Fri 25 Dec** — Citation chips (tap → source sheet), limitations block, "insufficient evidence" rendering, suggested questions, tests.
- **W6D5 Mon 28 Dec** — (buffer) run the eval questions in-app; fix rendering issues.

### Week 7 — Academy & actions

- **W7D2 Wed 30 Dec** — Learn: search, categories (Basics/Impacts/Solutions/Policy), featured article, list, Article Detail (read time, key takeaways, sources).
- **W7D3 Thu 31 Dec** — Take Action: categories (At Home/Travel/Food/Work-School), action detail, local "Mark as done", evidence label; avoid overstated claims.
- **W7D4 Fri 1 Jan** — Profile + Settings: saved locations, chat history, my actions, units (°C/°F, km/mi) applied app-wide via a formatter, data sources, privacy/terms; navigation + visual consistency pass. (1 Jan may be a holiday → shift into Mon buffer.)
- **W7D5 Mon 4 Jan** — (buffer) M6 check.

### Week 8 — QA & release

- **W8D2 Wed 6 Jan** — Branding & first run: SVG app icon + splash (iOS/Android assets), 3 onboarding slides, location permission screen, unit preferences, "You're all set", first-run gate (`onboardingDone`), SVG illustrations replacing placeholders.
- **W8D3 Thu 7 Jan** — UI bugs, accessibility labels/roles/contrast/font scaling, offline and poor-network handling, list/chart performance, versioning (`app.json`, Android `versionCode`, iOS build number).
- **W8D4 Fri 8 Jan** — Full E2E on Android + iOS.
- **W8D5 Mon 11 Jan** — Fastlane beta builds, release notes, known limitations.

## 7. Definition of done (per feature)

Works on Android and iOS · loading/error/empty/unavailable handled · source info visible · tests added and **actually run** (`yarn workspace mobile test`, lint, `tsc`) · README updated · committed.

## 8. Risks

| Risk                                          | Mitigation                                                       |
| --------------------------------------------- | ---------------------------------------------------------------- |
| Design images arrive late                     | Placeholder tokens; re-skin isolated to `theme/` + `packages/ui` |
| RN 0.88 library incompatibility (charts/maps) | Spike first; fallback options listed above                       |
| Render cold start looks like a bug            | Explicit "waking server" state; keep-warm ping                   |
| iOS signing / Pods issues                     | Done W1D1; simulator-only for MVP                                |
| React Query hooks break across workspaces     | Install and use only in `apps/mobile` (duplicate-React rule)     |
| Double retries (Axios + React Query)          | Retry only in React Query                                        |
