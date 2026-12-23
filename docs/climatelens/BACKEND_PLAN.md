# ClimateLens AI — Backend Plan (`apps/api`)

Companion: [OVERVIEW_PLAN.md](./OVERVIEW_PLAN.md) · [FRONTEND_PLAN.md](./FRONTEND_PLAN.md)
Budget: 2.5 h per working day. Dates: Tue 17 Nov 2026 → Mon 11 Jan 2027.

## 1. Architecture

```
RN app ──React Query + Axios──▶ Render Free (Express + TS) ──▶ Supabase Postgres (pooler)
                          │                         ▲
                          ├──▶ NASA POWER (ingestion/refresh only, not per request)
                          └──▶ Claude API (assistant only; its tools read the DB through our services)
```

- Provider data is **ingested into Postgres** for seed locations; API reads from DB (fast, no provider outage on user path, cache = the table + `retrieved_at`).
- No user auth in MVP. Only the backend talks to the DB; **RLS enabled, no public policies**.

## 2. Stack & conventions

Node 22 LTS target (dev machine has v26 — pin `engines`/`.nvmrc`), Express, TypeScript, Zod (backend validation only; response types live in `packages/shared`, types only), `pg` + plain SQL migrations (default; Drizzle optional), `pino` logging, `helmet`, `cors`, `express-rate-limit`, Jest + Supertest, `@anthropic-ai/sdk`.
Structure:

```
apps/api/src/
  server.ts  app.ts  config/env.ts (Zod-validated)
  modules/ locations/ climate-data/ climate-analysis/ assistant/ academy/ actions/
  providers/ nasa-power/ (client, normalise, fixtures)   anthropic/
  middleware/ validate, errorHandler, rateLimit, requestId
  database/ pool.ts  migrations/  seeds/
```

Response envelope: `{ data, meta }` on success; `{ error: { code, message, details? } }` on failure. Every climate payload carries a `provenance` object.

## 3. Data model (initial)

- `locations(id, name, level[city|district|state|country], country_code, admin1, lat, lon, representative_note, is_popular boolean, region, supported boolean)`
- `datasets(id, provider, name, variable[temperature|precipitation|humidity|wind|solar], unit, data_type[observed|reanalysis|projection], spatial_resolution, temporal_resolution, coverage_start, coverage_end, source_url, licence, attribution, limitations)`
- `climate_observations(id, location_id, dataset_id, period_start, period_end, granularity[month|year], value numeric null, quality_flag, retrieved_at)`
- `learning_topics(id, category[basics|impacts|solutions|policy], title, summary, body, read_minutes, featured, key_takeaways[])`, `learning_sources`, `actions(id, category[home|travel|food|work_school|community], title, description, evidence_level)` (W7)
- State/country locations use one representative point (disclosed); no polygon averaging in MVP.
- unique `(location_id, dataset_id, period_start, granularity)`; missing values stored as NULL (never 0/filled).

`provenance` = `{ sourceName, sourceUrl, variable, unit, dataType, periodStart, periodEnd, baseline?, spatialResolution, retrievedAt, limitations[] }`.

## 4. API contract

```
GET  /api/v1/health
GET  /api/v1/locations/search?q=&type=&region=&limit=
GET  /api/v1/locations/popular
GET  /api/v1/locations/nearest?lat=&lon=          (haversine; 404 NO_SUPPORTED_LOCATION if > 150 km)
GET  /api/v1/locations/:locationId
GET  /api/v1/climate/indicators?locationId=
GET  /api/v1/climate/summary?locationId=          (includes baseline anomaly + deterministic `insight` text)
GET  /api/v1/climate/timeseries?locationId=&variable=&from=&to=&granularity=month|year
POST /api/v1/climate/compare      { locationIds:[a,b], variable, from, to }   (returns `takeaway` text)
POST /api/v1/assistant/ask        { question, locationId? }
GET  /api/v1/learning/topics?category=&q=
GET  /api/v1/learning/topics/:id
GET  /api/v1/actions?category=
```

`variable` enum: `temperature | precipitation | humidity | wind | solar` (exact NASA POWER parameter names verified W3D1; all long-term means, never live weather). **No AQI, no live weather, no projections** in MVP.
Compare variables: temperature, precipitation, humidity. Baseline default **1991–2020**; every anomaly/insight includes the baseline period. Current year (2026) is compared against this baseline.
`insight`/`takeaway` strings are template-generated from numbers (not LLM), e.g. "Annual mean temperature in 2024 was X°C, Y°C above the 1991–2020 baseline (reanalysis, ~50 km grid)".
Compare returns `422 INCOMPATIBLE_DATASETS` with reasons when variable/unit/period/dataset/method differ.

## 4b. Device-only data

No server-side user data in MVP (saved locations, chat history, completed actions, units live on device). Assistant requests are stateless: the app may send the last few turns; server does not store them.

## 5. Climate-science rules enforced in code

Weather ≠ climate (no current-weather endpoint) · `dataType` always present · period + baseline in every aggregate · trend values are labelled "computed by ClimateLens (linear fit)" · no risk scores · no attribution of local events · missing data → `available:false` + reason · no fabricated URLs (source URLs come only from `datasets` rows).

## 6. Environment variables (`apps/api/.env.example`, never commit `.env`)

```
NODE_ENV=development
PORT=4000
DATABASE_URL=            # Supabase *pooler* (session mode) connection string
ANTHROPIC_API_KEY=       # backend only
ASSISTANT_MODEL=claude-haiku-5-5
CORS_ORIGINS=
ASSISTANT_DAILY_LIMIT=30
```

## 7. Day-by-day (BE days only, 2.5 h each)

### Week 1

- **W1D2 Wed 18 Nov** — Scaffold `apps/api` workspace: tsconfig, ESLint/Prettier alignment with root, Zod env, pino, `/health`, error handler, jest+supertest, turbo `dev/build/test` tasks; `.env.example`. _Done:_ `yarn workspace api dev` + health test passes.
- **W1D5 Mon 23 Nov** — (buffer) create Supabase + Render accounts; run one NASA POWER request manually and save raw JSON.

### Week 2 — DB + locations

- **W2D1 Tue 24 Nov** — Supabase project; pooler URL; `pool.ts`; migrations for `locations`, `datasets`; migration runner script; RLS on.
- **W2D2 Wed 25 Nov** — Seed 30–50 locations (clearly labelled seed, lat/lon from a verified source; `is_popular`, `region`); `search` (name/ILIKE, ranking, `type`/`region` filters, limit), `popular`, `nearest` (haversine, 150 km cut-off) and `detail`; Zod validation; tests: valid, no results, ambiguous, invalid input, filter combos, nearest out-of-range, DB error.
- **W2D5 Mon 30 Nov** — (buffer) Render deploy (root `apps/api`, build/start commands, env vars), verify `/health`; CORS; document. _Deployed: `https://climatelens-api-3u72.onrender.com` (the `-3u72` suffix is Render's, added because the name was taken). Verified on the public URL: `/health`, `/locations/search`, `/popular`, `/nearest` and a 400 for bad input; the iOS dev app also loaded Popular from it. Build and start flow was first verified in a clean clone (build 21 s, clean SIGTERM exit)._ Deviations: the Render root directory is left blank (the repo root), not `apps/api`, because Yarn needs the root `yarn.lock` and workspace files; the build uses `yarn workspaces focus api` so React Native's dependencies are not installed; region is Singapore (Render has no Mumbai); CORS stays empty because the native app is not a browser. Setup: [render.yaml](../../render.yaml) and apps/api/README.md ("Deploying to Render").

### Week 3 — NASA POWER (riskiest; protect this week)

- **W3D1 Tue 1 Dec** — Provider spike per Prompt 4: read docs, confirm coverage/start year, parameters (e.g. air temperature, precipitation — exact names verified), units, grid resolution, licence/attribution, rate limits, fill-value handling (e.g. -999). Save fixtures in `providers/nasa-power/fixtures`. If blocked → isolated, clearly labelled mock adapter + documented blocker. _Done 2026-11-25, not blocked: findings in [NASA_POWER_SPIKE.md](./NASA_POWER_SPIKE.md), five fixtures and a 13-test provider contract. Headlines: the baseline is complete; the monthly series has a 13th "annual" key and `-999` fills; solar starts in 1984 and is satellite-derived; 2026 is a partial year (so "current year vs baseline" needs a decision); grid cells are 0.5 x 0.625 deg (meteorology) and 1 deg (solar), not "~50 km" for both; licence is open (CC BY 4.0) with a citation request; no published rate limit, so we throttle._
- **W3D2 Wed 2 Dec** — `nasa-power` client + normaliser (dates, units, fill values → NULL) for 5 variables (temperature, precipitation, humidity, wind, solar), `climate_observations` migration, ingestion script for seed locations (throttled, resumable, idempotent upsert). _Spike-driven requirements: request `start=1981` to **the current year** (dynamic, never a hard-coded year) and find each variable's latest real month from the data; the ingestion is re-runnable monthly and refreshes recent months; drop the `YYYY13` annual keys and compute annual values ourselves; check each unit against the expected one; `community=RE`; sequential requests at least 1 s apart; migration 004 adds `satellite_derived` to `datasets.data_type` (solar is not "observed"); insert the five `datasets` rows with the real source URL, attribution and API version._ _Done 2026-11-26. Built: `providers/nasa-power/` (client with throttle, retries and a current-year end; Zod-checked response; normaliser; dataset definitions), migrations 004 (`satellite_derived`) and 005 (`climate_observations` with CHECK constraints), `modules/climate-data/` (repository + `ingestClimate`), and `yarn workspace api ingest` (`--only`, `--dry-run`, `--resume`). Run for real against Supabase: 42 locations in 73 s, **113,862 rows (18 MB)**, 0 null rows, 5 `datasets` rows; re-running leaves the count unchanged; stored values reconcile with NASA's own annual figures (Ahmedabad 2020: 26.81 °C, 981 mm). Tests: 160 unit tests plus 16 opt-in real-database tests (rolled back). Deviations: one request per location (42), not per grid cell (33), because the cell formula is only assumed; months before the first real value and after the last real value are dropped, only interior gaps are stored as NULL; the datasets rows are written by the ingestion run, not by a migration; `provider_version` is stored per row._
- **W3D3 Thu 3 Dec** — `climate-analysis`: annual means/totals, baseline (1991–2020, stated), anomaly, linear trend per decade; min/max/range per year; template `insight` text; `/indicators` + `/summary` with provenance; tests against fixtures. _Spike-driven requirements: annual rainfall = sum of (month mm/day x days in month); the current-year figure follows the decision in NASA_POWER_SPIKE.md section 8A (default: same months of the year vs the same months of the baseline, labelled year-to-date); provenance carries per-variable resolution and data type; solar has no data before 1984. \_Finding from the stored data (2026-11-26): Ahmedabad's 2025 mean temperature is 26.73 °C against a 1991-2020 baseline of 27.65 °C, an anomaly of **-0.92 °C**, not the sample screen's +1.2 °C (illustrative). So the insight text must handle negative and near-zero anomalies ("below", "close to") and never assume warming; the figure is reanalysis output for one grid cell, so it is stated as such and not interpreted as a trend._ _Done 2026-11-26. Built: `modules/climate-analysis/` with a pure `analysis.ts` (baseline from 30 complete years, anomaly, year-to-date against the same baseline months, last complete year with highest/lowest month and range, least-squares trend per decade needing 15+ complete years), `insight.ts` (template: above / below / close to under 0.25 °C, representative-point wording for non-cities, no causes), `indicators.ts` (numbers + per-variable provenance), a repository (4 read-only queries), service, Zod-validated routes, and `GET /api/v1/climate/summary|indicators?locationId=`. Checked against the real Supabase data: Ahmedabad baseline 27.65 °C, 2025 at 26.73 °C (anomaly -0.92 °C), Jan–Oct 2026 weather vs Jan–Jul 2026 solar. Tests: 32 analysis tests on the real fixtures, plus insight, route, repository-SQL and 2 opt-in real-database tests. Decisions: fewer than 3 real months in the current year falls back to the last complete year with a `fallbackReason`; an incomplete baseline returns `available:false` rather than a guess; computation is in TypeScript, not SQL. Finding: the 1981–2025 trend for Ahmedabad's grid cell is slightly negative (-0.13 °C per decade), so the app must show it as a computed number for one reanalysis cell, not as a statement about climate change._
- **W3D5 Mon 7 Dec** — (buffer) spot-check 3 locations vs NASA POWER; fix drift. _Done 2026-11-30 (early). `apps/api/scripts/spot-check.mjs` fetches NASA live for Ahmedabad, London and Chennai, recomputes every number with separate code (monthly rain from mm/day × days, baselines, year-to-date against the same months, last complete year, highest/lowest month, OLS trend) and compares it with `/climate/indicators`: 150 numbers, units included. Result: no drift at all (latest months, baselines and anomalies match NASA exactly; the stored data is current). It did find one real bug: the API rounded to 2 decimals and the app rounded again, so 7 numbers could show wrong digits (wind baseline 3.5452 showed 3.6, solar 3.9464 showed 4.0, and trends showed false precision such as −0.050). Fixed by sending six decimals and rounding once, in the app. 0 differences afterwards._

### Week 4

- **W4D1 Tue 8 Dec** — `/timeseries`: validate variable/from/to/granularity (month|year), gap flags, completeness %, indexes, min/max/range; tests for ranges, units, missing years.
  - _Outcome:_ `GET /api/v1/climate/timeseries` built (year/month points, partial years `null`, baseline shared with `/summary`); see `learn/12-timeseries.md`.
  - _Addition (W4D4):_ monthly series also return `baseline.monthly`, the 12 calendar-month baselines (each month's mean over 1991–2020; rain as the mean monthly total). It reuses the rows already loaded for the annual baseline, so there is no new query; yearly series return `monthly: null`.

### Week 5

- **W5D1 Tue 15 Dec** — `/compare` (temperature, precipitation, humidity) with compatibility checker (variable, unit, dataset, period overlap, granularity); returns overlap period, disclosed differences and deterministic `takeaway`; `422` otherwise; location payload exposes lat/lon + resolution; map-marker data (annual mean temp per supported location) via a lightweight `GET /climate/map-markers` (cached).

  - _Outcome:_ `POST /api/v1/climate/compare` built on the existing yearly timeseries (no new query): both places' yearly values and differences, each place's latest common year against its own 1991–2020 baseline, `takeaway`, and `differences` that are disclosed but never block (representative point, different kinds of place, grid sizes, identical values = one grid cell). Refuses with `422 INCOMPATIBLE_DATASETS` and one reason per problem (no data, incomplete baseline, no common year, unit/dataset/baseline/time-step mismatch). Default range is the last ten years. `GET /api/v1/climate/map-markers` returns 42 markers (~7 KB) in one query, coloured by anomaly vs 1991–2020, cached an hour. `ClimateLocation` now carries `lat`/`lon`; the compare answer adds each place's grid `resolution`. Humidity differences are written in percentage points. Decisions: POST per the plan with `useQuery` in the app; different kinds of place are allowed and disclosed; markers coloured by anomaly. See `learn/13-compare-and-map-markers.md`. Found: Ahmedabad and Gujarat (and London and the United Kingdom) share a grid cell, so their values are identical and their markers will sit almost on top of each other.

- **Home redesign support (2026-12-03, unplanned)** — a 1951–1980 baseline for the Home warming card.

  - _Outcome:_ NASA POWER starts in 1981, so the baseline comes from **NASA GISTEMP v4** (anomalies vs 1951–1980; findings in [GISTEMP_SPIKE.md](./GISTEMP_SPIKE.md)). Built: `providers/gistemp/` (download client with a named User-Agent, because GISS drops Node's default; a NetCDF3 reader that parses the header with `netcdfjs` and reads single cells from the bytes; normaliser; a tiny NetCDF writer for tests), migration 006 (`temperature_anomaly` variable), `yarn workspace api ingest:gistemp` (both grids, 42 places, 75,912 rows, one transaction per place) and `GET /api/v1/climate/warming` (`warming.ts`: complete years only; 250 km grid, else 1200 km when under 25/30 baseline or 10 recent years; rise from GISTEMP only; recent temperature from NASA POWER over the same years; earlier temperature = recent − rise, `estimated: true`). Run against Supabase on 2026-12-03: every place answers; Mumbai, Pune, Maharashtra and Surat use 1200 km; Cairo's recent period is 2011–2023. _Open item:_ deploy, then run `migrate` and `ingest:gistemp` against production (already done on the shared Supabase database), and add `ingest:gistemp` to the monthly refresh.

- **World vs pre-industrial (2026-12-04, unplanned)** — the global mean against 1850–1900 for a Home "World" card.
  - _Outcome:_ GISTEMP's `GLB.Ts+dSST.csv` (global Land-Ocean index, vs 1951–1980) is parsed strictly (`providers/gistemp/global.ts`), stored by `ingest:gistemp` in a new `global_temperature_anomalies` table (migration 007, 146 complete years), and served by `GET /api/v1/climate/global-warming` (cached for an hour). The 1850–1900 offset follows the GISS FAQ: −mean(1880–1899) − 0.038 °C = **0.1865 °C**, so 2024 = 1.47 °C (NASA's figure), 2025 = 1.38 °C, and 2016–2025 = 1.20 °C. The offset is global and is never applied to local numbers. Run against Supabase on 2026-12-04. See [GISTEMP_SPIKE.md](./GISTEMP_SPIKE.md) §7.

### Week 6 — Ask Climate AI

- **W6D1 Tue 22 Dec** — Tools over the existing services (`find_location`, `get_local_warming`, `get_history`, `compare_locations`, `get_global_warming`, `get_impact_notes`), a per-request source registry, sourced impact notes and a system prompt (weather vs climate, reanalysis vs projection, cite only issued IDs, no attribution, refuse forecast/AQI/live-weather questions, honest answer on human survival). _Replaces the separate intent-extraction call: the model picks the tools._ _Built 2026-12-21._ _Open item:_ the India monsoon note was checked only through search summaries; read the MoES chapter before a public release.
- **W6D2 Wed 23 Dec** — Claude tool loop (`claude-haiku-5-5`, structured output `{answer, citationIds[], limitations[], sufficientEvidence, followUps[]}`), citation validator (drops IDs not issued), number check (numbers in the answer must appear in a tool result, else flagged), rate limit per IP/day, 30 s timeout, safe errors, questions never logged. _Built 2026-12-21._ Checked against the real database with a scripted model; **not yet run against the real Claude API** (no key). Errors are 500/501, not 503, because the app shows 503 as "server waking up". _Open items:_ set `ANTHROPIC_API_KEY` locally and on Render, set a spend limit, run the 15-question eval.
- **W6D5 Mon 28 Dec** — (buffer) evaluation set (15 Q: supported, unsupported location, no data, projection request, "was this flood caused by climate change?", prompt-injection); record results in `docs/`.

### Week 7

- **W7D1 Tue 29 Dec** — Migrations + seed for 6 topics (spread over Basics/Impacts/Solutions/Policy) and 12 actions (Home/Travel/Food/Work-School) with verified source URLs and evidence level; no unsourced quantified claims; endpoints `learning/topics` (category + `q` search), `learning/topics/:id`, `actions` (category); tests for empty/unknown id.

### Week 8

- **W8D1 Tue 5 Jan** — Security/readiness: helmet, strict CORS, rate limits, payload limits, dependency audit, secrets scan, RLS verification, structured logs w/o PII, graceful shutdown, Render config, keep-warm note; integration test suite run. _Ask AI part done early on 2026-12-22: signed device tokens tied to the phone's own id (Keychain UUID / ANDROID_ID, stored as an HMAC), 10 questions per phone per 24 h in Postgres, no IP limits (removed in migration 010), 4 kB body limit, input cleaning, off switch (see ASK_AI_PLAN.md)._ _Still to do before the public release: check Supabase's TLS certificate, see [future/db-certificate-check.md](./future/db-certificate-check.md)._
- **W8D4/D5** — Support FE E2E; finalise `docs/` API reference + known limitations.

## 8. Testing

Unit (normaliser, analysis, compatibility, citation validator) · integration with Supertest + test DB/transaction · provider fixtures (no live network in CI) · mocked Claude API. Run `yarn workspace api test`, `lint`, `tsc` before each commit; add `api` job to Jenkinsfile/lefthook.

## 9. Risks

| Risk                                                    | Mitigation                                                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| NASA POWER coverage/rate/format differs from assumption | W3D1 spike; mock adapter fallback; ingest offline                                              |
| Supabase IPv6 vs Render IPv4                            | Use pooler URL (verified W2D1)                                                                 |
| Free-tier sleep/pause                                   | Cold-start UX on FE; keep-warm; Supabase pause awareness                                       |
| AI hallucination / cost                                 | Structured retrieval, citation validator, number check, rate limit, Claude Console spend limit |
| Seed coordinates wrong                                  | Use a verified gazetteer; document source                                                      |
