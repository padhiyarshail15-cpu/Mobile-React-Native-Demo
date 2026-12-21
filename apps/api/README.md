# ClimateLens API

Express 5 + TypeScript backend for the ClimateLens app.

## Setup

```bash
cp apps/api/.env.example apps/api/.env   # optional; defaults work without it
```

## Commands

Run from the repository root, or prefix with `yarn workspace api`:

| Command                                       | Purpose                                                                                              |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `yarn workspace api dev`                      | Start with watch mode on `PORT` (default 4000)                                                       |
| `yarn workspace api build`                    | Compile to `dist/` (tests excluded)                                                                  |
| `yarn workspace api start`                    | Run the compiled server                                                                              |
| `yarn workspace api migrate`                  | Apply new SQL files from `migrations/`                                                               |
| `yarn workspace api seed`                     | Insert or update the seed locations (safe to re-run)                                                 |
| `yarn workspace api ingest`                   | Fetch NASA POWER for every location and store the monthly values (safe to re-run)                    |
| `yarn workspace api ingest:gistemp`           | Download NASA GISTEMP: each location's monthly anomalies and the global yearly mean (safe to re-run) |
| `yarn workspace api ingest:cru`               | Download CRU TS rain: each location's monthly totals from 1951 (safe to re-run)                      |
| `node apps/api/scripts/spot-check.mjs 1 29 5` | Recompute the app's numbers from live NASA data and compare (API must be running)                    |
| `yarn workspace api test`                     | Run Jest tests (no database needed)                                                                  |
| `yarn workspace api typecheck`                | Type-check without emitting                                                                          |
| `yarn workspace api lint`                     | Lint with the shared ESLint config                                                                   |

## Endpoints

Success: `{ "data": ..., "meta": ... }`. Failure: `{ "error": { "code", "message", "details"? } }`.

| Endpoint                                                                      | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health`                                                          | Liveness check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `GET /api/v1/locations/search?q=&type=&region=&limit=`                        | `q` 2-100 chars (optional); `type` city\|district\|state\|country; `region` exact, any case; `limit` 1-50 (default 20). Ranked: exact name, prefix, contains, then state-name prefix.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /api/v1/locations/popular`                                               | Popular locations (max 20)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `GET /api/v1/locations/nearest?lat=&lon=`                                     | Nearest city or district within 150 km (haversine), with `distanceKm`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /api/v1/locations/:locationId`                                           | One location                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /api/v1/climate/summary?locationId=`                                     | Home-screen numbers: the 1991–2020 baseline, the current period and its anomaly for each variable, one temperature sentence, and where each number came from                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET /api/v1/climate/indicators?locationId=`                                  | The same plus the last complete year (highest/lowest month, range) and a trend per decade                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `GET /api/v1/climate/timeseries?locationId=&variable=&granularity=&from=&to=` | One variable as a series of `month` or `year` points (default `year`, 1981 to the current year). Each point has `status` (`ok`, `partial`, `missing`), `monthsWithData`, `completeness`; a partial year has `value: null`. Includes the 1991–2020 baseline (with `baseline.monthly`, the 12 calendar-month baselines, on `month` series; `null` on `year` series), min/max/range and provenance. Invalid input returns 400; `from` after `to` returns `INVALID_RANGE`                                                                                                                                                                                                                                                                         |
| `POST /api/v1/climate/compare`                                                | Body `{ locationIds: [a, b], variable, from?, to? }` (`variable` is `temperature`, `precipitation` or `humidity`; default range is the last ten years). Returns both places' yearly values with their difference, each place's latest year against its own 1991–2020 baseline, a plain-text `takeaway`, and `differences` that are disclosed but do not block (a state or country is one representative point; different kinds of place; identical values, meaning one grid cell). Reads only, so it is safe to repeat. `422 INCOMPATIBLE_DATASETS` with a `details` list of reasons when the places cannot be compared fairly (no data, incomplete baseline, no common year, different unit or dataset); unknown place `404`; bad body `400` |
| `GET /api/v1/climate/map-markers`                                             | One list for the map: every place with a complete year, its `lat`/`lon`, that year's mean temperature (`value`), its difference from the place's own 1991–2020 mean (`anomaly`), and the grid `resolution`. Cached for an hour on the server and in `Cache-Control`                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `GET /api/v1/climate/warming?locationId=`                                     | The Home headline: how much warmer the place is than in 1951–1980. `change` is the NASA GISTEMP rise (recent years' mean anomaly minus 1951–1980), `recent` is the NASA POWER mean temperature over the same complete years (the last 10 full years, at least 8 of them complete), `baseline.value` is `recent − change` and marked `estimated: true`. `grid` says which GISTEMP grid was used (`250km`, or `1200km` when 250 km has gaps). `available: false` with `reason` (`no_data`, `baseline_incomplete`, `recent_incomplete`) when GISTEMP cannot answer; `recent.value`/`baseline.value` are `null` when NASA POWER has no recent temperature. Provenance for both sources                                                            |
| `GET /api/v1/climate/history?locationId=&from=&to=`                           | Every full year in the range against each variable's baseline: `points`, a `summary` (mean change, highest, lowest and latest year) and the long-term `trend`. Temperature (GISTEMP) and rain (CRU TS) against 1951–1980; humidity, wind and solar (NASA POWER) against 1991–2020. `from`/`to` default to the last 10 full years and go back to 1951                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET /api/v1/climate/global-warming`                                          | The whole world against pre-industrial (1850–1900): every complete year since 1880 (`series`), the last complete year (`latest`), the mean of the last ten (`recentMean`), the Paris `thresholds` `[1.5, 2]` and the `offset` added to GISTEMP's 1951–1980 anomalies (the 1880–1899 mean, adjusted by 0.038 °C as the GISS FAQ describes; about 0.19 °C). `available: false` with `reason` (`no_data`, `baseline_incomplete`) before the first ingest. Cached for an hour on the server and in `Cache-Control`                                                                                                                                                                                                                                |

`/climate/*` answers are computed from the stored months on every request (about 2,750 rows per place). The current year is compared with the **same months** of the baseline and labelled, e.g. "Jan–Oct 2026". Each variable has its own latest month (solar lags by about four months). A variable with no data, or whose baseline has a gap, returns `available: false` with a `reason` and no numbers. Rain is a total in mm, not mm/day.

Error codes: `VALIDATION_ERROR` (400, with per-field `details`), `NOT_FOUND` (404 unknown route), `LOCATION_NOT_FOUND` (404), `NO_SUPPORTED_LOCATION` (404, nothing within 150 km), `BAD_REQUEST` (400, e.g. malformed JSON), `INTERNAL_ERROR` (500, details are logged, never returned).

State, district and country rows use one representative point (stated in `representativeNote`), not an area average. Every location carries `coordinateSource`: the seed data is approximate (0.01°) and cross-checked against a public geocoder.

## Configuration

`DATABASE_URL` is required: the server and the migration runner refuse to start without it (Supabase: Connect > Session pooler). Keep it in `apps/api/.env`, which is git-ignored.

## Database

Plain SQL migrations live in [migrations/](./migrations), named `001_snake_case.sql`. `yarn workspace api migrate` applies the ones not yet recorded in `schema_migrations`, each inside a transaction. Never edit a migration that has run; add a new file. Row Level Security is on for every table, and only this backend connects.

`yarn workspace api seed` upserts the ~40 locations in [seeds/locations.ts](./src/database/seeds/locations.ts); run it after `migrate`.

### Climate data (NASA POWER)

`yarn workspace api ingest` downloads monthly values for temperature, rainfall, humidity, wind and solar for every supported location (about 75 seconds for 42 places, one request at a time) and stores them in `climate_observations` (about 114,000 rows, 18 MB). It is safe to run again at any time: rows are updated in place, never duplicated, and each location is saved in one transaction. Run it monthly to pick up new months and NASA's revisions.

| Command                                           | Effect                                                                       |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `yarn workspace api ingest`                       | every supported location                                                     |
| `yarn workspace api ingest --only=Ahmedabad,Pune` | only these places (case-insensitive)                                         |
| `yarn workspace api ingest --dry-run`             | fetch and check everything, write nothing                                    |
| `yarn workspace api ingest --resume`              | skip places already ingested in the last 12 hours (after an interrupted run) |

How it asks NASA for data, and why, is in [docs/climatelens/NASA_POWER_SPIKE.md](../../docs/climatelens/NASA_POWER_SPIKE.md). The short version: the end year is always the **current year** (never a fixed one), the latest real month is read from the data per variable, missing values (`-999`) are stored as `NULL` and never as 0, the `YYYY13` annual keys are skipped, and a unit that differs from the expected one stops the run. The run also stops early on a systemic problem (unit or format change, or persistent rate limiting) instead of repeating it for every place; the exit code is 1 when anything failed.

### Long-term warming (NASA GISTEMP)

`yarn workspace api ingest:gistemp` downloads GISTEMP's two gridded files (about 37 MB, once per run, kept in memory) and stores the monthly anomalies of the grid cell nearest to each location from 1951 onwards (75,912 rows on 2026-12-03). It also stores GISTEMP's global yearly mean (`GLB.Ts+dSST.csv`, 146 complete years from 1880) in `global_temperature_anomalies` for `/climate/global-warming`. Run it monthly, after GISS publishes around the 10th; it rewrites the full series because GISS revises past values. `--only=Name,Name` and `--dry-run` work as for `ingest`. Needs migrations 006 and 007. Why GISTEMP, the file format and the rules: [docs/climatelens/GISTEMP_SPIKE.md](../../docs/climatelens/GISTEMP_SPIKE.md).

`yarn workspace api ingest:cru` downloads CRU TS's decadal rain files (about 420 MB, once per run, one at a time) and stores the monthly totals of the grid cell nearest to each location from 1951. It backs the rain comparison with 1951–1980 (`GET /climate/history`); humidity, wind and solar there come from NASA POWER against 1991–2020. Run it when CRU publishes a new version, about once a year. `--only=Name,Name` and `--dry-run` work as for `ingest`. CRU TS is under the Open Database License (attribution and share-alike). Details: [docs/climatelens/CRU_TS_SPIKE.md](../../docs/climatelens/CRU_TS_SPIKE.md).

### Real-database tests

`yarn workspace api test` uses fakes and needs no database. The SQL itself is tested against a seeded database with read-only queries; these tests are skipped unless you opt in:

```bash
cd apps/api && TEST_DATABASE_URL="$(grep '^DATABASE_URL=' .env | cut -d= -f2-)" npx jest locations.repository.integration
```

## Code layout

`src/modules/locations/`: `routes` (HTTP + validation) → `service` (rules) → `repository` (SQL). `src/server.ts` is the only place real dependencies are created.

`src/modules/climate-analysis/`: `analysis.ts` (pure maths: baseline, anomaly, year-to-date, trend), `insight.ts` (the sentence), `indicators.ts` (assembles numbers + provenance), `climate-analysis.repository.ts` (SQL) → `service` → `routes`.

`warming.ts` (pure: GISTEMP rise, grid choice, NASA POWER temperature) backs `/climate/warming`; `global-warming.ts` (pure: the 1850–1900 offset, latest year, 10-year mean) backs `/climate/global-warming`.

`src/providers/gistemp/`: `client.ts` (download + gunzip, retries, a named User-Agent), `grid.ts` (reads the NetCDF header with netcdfjs, then single cells straight from the bytes), `normalise.ts` (one place's monthly rows), `global.ts` (strict parser for the global CSV), `datasets.ts` (files, labels, citation), `fixtures/writeGridFixture.ts` (writes tiny NetCDF files for tests). `ingestGistemp.ts` in `src/modules/climate-data/` is the orchestration.

`src/providers/nasa-power/`: `client.ts` (HTTP: throttle, retries, current-year end), `schema.ts` (Zod check of NASA's response), `normalise.ts` (clean monthly rows), `datasets.ts` (what we ask for and how each variable is labelled), `fixtures/` (real saved responses; tests never call NASA). `src/modules/climate-data/`: the repository (SQL) and `ingestClimate.ts` (the orchestration behind `yarn ingest`).

Environment variables are validated at startup in [env.ts](./src/config/env.ts). Invalid values stop the server with a clear message. See [.env.example](./.env.example) for the full list.

## Deploying to Render

The service is described in [render.yaml](../../render.yaml) at the repository root. Render builds from the branch you create the Blueprint from (use `main`).

| Setting       | Value                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| Build command | `corepack enable && yarn workspaces focus api && yarn workspace api build`           |
| Start command | `node apps/api/dist/server.js`                                                       |
| Health check  | `GET /api/v1/health`                                                                 |
| Region / plan | Singapore (closest to the Supabase database) / Free                                  |
| Variables     | `NODE_VERSION=22`, `PORT=10000`, `LOG_LEVEL=info`, `DATABASE_URL` (secret, prompted) |

Steps (once):

1. Merge to `main` and push.
2. Render Dashboard > **New** > **Blueprint** > connect this repository, branch `main`.
3. When prompted, paste `DATABASE_URL` (the Supabase **session pooler** string). It is stored only in Render.
4. Wait for the first deploy, then check `https://<service>.onrender.com/api/v1/health`.

Notes:

- **Migrations are not run on deploy.** Run `yarn workspace api migrate` from your machine, against the same `DATABASE_URL`, before deploying code that needs a new migration. Every environment shares one Supabase project for now.
- **Free tier:** the service sleeps after 15 minutes without traffic and takes about a minute to wake. The mobile app allows 60 seconds and shows a "server is waking up" message.
- **CORS:** `CORS_ORIGINS` is left empty on purpose. The mobile app is not a browser, so CORS does not apply to it.
- **Logs:** request URLs are logged with `lat` and `lon` redacted. Check them under the service's **Logs** tab.
- **Trying the production build locally:** `yarn workspace api build`, then `node apps/api/dist/server.js` from the repository root with the same variables.
