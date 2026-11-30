# Turning stored months into climate numbers (W3D3)

W3D2 stored one row per place, variable and month. W3D3 answers the question the app actually asks: **"is this place
warmer or cooler than usual?"** The answer is computed on every request from the stored months.

```
GET /api/v1/climate/summary?locationId=1
  routes        parse ?locationId (Zod) → 400 if it is not a positive whole number
  service       location exists? no → 404.  yes → load 3 things in parallel
  repository    location, datasets (where numbers come from), monthly rows, download info
  indicators    pure: rows in → numbers + provenance out
    └─ analysis   baseline, anomaly, year to date, last complete year, trend
    └─ insight    one sentence about temperature
```

The maths (`analysis.ts`) is **pure**: months in, numbers out, no database, clock or network. That is why 32 tests can
run in about a second against the real NASA files.

## 1. Baseline and anomaly

- **Baseline** = the average of 1991–2020 (30 years). It is always printed with the numbers.
- **Anomaly** = this period minus the baseline. Negative means cooler than the baseline. Ahmedabad 2025: 26.73 − 27.65
  = **−0.92 °C**, so the text says "below", never "warming".
- We need **all 30 baseline years complete** (every month a real value). One gap and the variable returns
  `available: false, reason: "baseline_incomplete"`. A smaller baseline would quietly change what the anomaly means.

## 2. Annual values: means for most, a total for rain

- Temperature, humidity, wind, solar: the mean of the 12 months.
- Rain: NASA gives **mm per day**, so each month is `mm/day × days in that month`, and the year is the sum. That is why
  `daysInMonth` knows leap years (2020 has 366 days of rain, 2021 has 365).
- Only **complete years** get a yearly value. A year with a missing month is left out, never filled in.

## 3. The current year is unfinished

On 2026-11-26 weather ran to October and solar to July. Comparing 10 months with a whole-year baseline would make a
warm year look cooler or a wet year look dry, so we compare **the same months**: Jan–Oct 2026 against Jan–Oct of
1991–2020, and the label says so ("Jan–Oct 2026").

- Fewer than **3** real months (counted from January without a gap): too noisy, so we show the last complete year and add
  `fallbackReason: "too_few_months"`.
- Each variable finds its own latest month, so solar says "Jan–Jul 2026" while temperature says "Jan–Oct 2026".

## 4. Trend

A straight line through the yearly values (least squares), multiplied by 10 to give "per decade". It needs at least 15
complete years and is labelled "computed by ClimateLens". For Ahmedabad's grid cell it is **−0.13 °C per decade**.
That is what this one reanalysis cell shows; it is not a statement about global warming, and the app must not present it
as one.

## 5. The insight sentence

A fixed template with computed numbers:

> For Ahmedabad, the average temperature in Jan–Oct 2026 was 29.4 °C, 0.8 °C above the 1991–2020 average for the same
> months of 28.6 °C.

- Under 0.25 °C either way it says "close to". 0.25 is our choice, not a scientific rule.
- It never says why, and never predicts. For a state or district it says "the representative point for Gujarat".
- It rounds halves up on purpose: `27.65.toFixed(1)` gives `27.6` because 27.65 is stored as 27.6499…, which would look
  wrong next to 26.7 and −0.9.
- It works from the full-precision numbers, not from the rounded ones the screen shows (see "Round once" below).

## Round once

The API used to round every number to 2 decimals, and the app then rounded again for display. Two roundings can
disagree with one: the wind baseline is 3.54525, which the API sent as 3.55 and the app showed as **3.6**; the true value
shows as **3.5**. The W3D5 spot-check found this. Now the API sends six decimals (`roundForApi`, which only removes
float noise such as 3.5452500000000007) and the app rounds once, when it draws the number. The same applies to the
insight sentence. Rule: **only the last step before the user's eyes rounds.**

## 6. Provenance

Every variable carries where it came from: source name and URL, the dataset's own variable name, the source unit
(rain is `mm/day` at the source, `mm` in our total), data type (reanalysis or satellite-derived), grid size, first and
last real month, the baseline, when we downloaded it, NASA's version, limitations, licence and attribution. Honest
labelling is part of the feature.

## 7. Why TypeScript and not SQL

Each place has about 2,750 rows. Loading them and computing in TypeScript is fast (tens of milliseconds), easy to test
with fixtures, and keeps rules like "same months", "complete years" and "needs 3 months" readable. SQL would be
harder to test and to explain. If a place ever needs a million rows, revisit.

## 8. Two details in the repository

- `EXTRACT(YEAR FROM period_start)::int` returns plain numbers. Reading a `date` column as a JavaScript `Date` brings
  time zones in, and `2020-01-01` can turn into 31 December on a machine in another zone.
- `numeric` comes back from `pg` as a string, so values are converted with `Number()`. A real `0` stays `0`; only SQL
  `NULL` becomes `null`.

## 9. How the two endpoints work, end to end

```
 Mobile app                       API (Express)                                Supabase Postgres
 ──────────                       ─────────────                                ─────────────────
 useClimateSummaryQuery(id)
 └─ GET /climate/summary?locationId=1 ─▶ routes     validate locationId (Zod)
                                          │
                                          ▼
                                         service    findLocation(id) ────────▶ locations  (only `supported` places)
                                          │              │ not found
                                          │              └──▶ 404 LOCATION_NOT_FOUND
                                          │
                                          │  then three queries at the same time (Promise.all):
                                          ├─ listDatasets() ─────────────────▶ datasets               unit, source, licence
                                          ├─ monthlyObservations(id) ────────▶ climate_observations   every month, 1981 → now
                                          └─ retrievalInfo(id) ──────────────▶ climate_observations   when we downloaded it, version
                                          ▼
                                         indicators.ts  buildIndicators()  (pure maths, no database)
                                          │   per variable:
                                          │   ├─ baseline   = mean of the 1991–2020 annual values
                                          │   ├─ current    = this year's real months vs the SAME months of the baseline
                                          │   ├─ anomaly    = current − baseline
                                          │   ├─ lastCompleteYear + highest / lowest month
                                          │   ├─ trend      = straight-line fit, per decade
                                          │   └─ provenance = source, resolution, limitations, licence
                                          ▼
                                         insight.ts     one template sentence about temperature
                                          │
                                          ▼
                                         /summary only: toSummary() drops lastCompleteYear and trend
                                          │
 ◀── { data: { location, baseline, variables, insight }, meta } ┘
 │
 ▼
 formatMetric / formatAnomaly    the ONLY place numbers are rounded (the API sends six decimals)
 │
 ▼
 ClimateCard · tiles · insight · source lines
```

|                  | `/climate/summary`            | `/climate/indicators`                           |
| ---------------- | ----------------------------- | ----------------------------------------------- |
| Used by          | Home                          | Location Details (Overview · History · Metrics) |
| Per variable     | baseline, current, provenance | the same, plus `lastCompleteYear` and `trend`   |
| Database queries | the same four                 | the same four                                   |

The two endpoints share one code path (`load()` in `climate-analysis.service.ts`); `summary` only trims the result.

Both read **stored** data. NASA is only called by `yarn workspace api ingest`, never while the app is in use:

```
 NASA POWER ──(ingest, monthly)──▶ climate_observations ──(every request)──▶ analysis ──▶ app
```

## Try it

```
yarn workspace api dev
curl "localhost:4000/api/v1/climate/summary?locationId=1"
curl "localhost:4000/api/v1/climate/indicators?locationId=1"
```
