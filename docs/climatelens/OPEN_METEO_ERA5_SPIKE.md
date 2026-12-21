# Open-Meteo ERA5 spike: rain and humidity back to 1951

> **Switched off on 2026-12-17.** The app no longer reads ERA5: its rain is weak before about 1979 (it showed
> Ahmedabad's rain about doubling), and the free-tier backfill took about 10 days. Rain now comes from CRU TS
> ([CRU_TS_SPIKE.md](CRU_TS_SPIKE.md)) and humidity from NASA POWER against 1991–2020. The provider code and
> `ingestEra5.ts` stay in the repository, unused, with no yarn script.

Why: the 1951–1980 baseline (the Home card, the History tab) needs rain and humidity. NASA POWER starts in 1981 and
GISTEMP only has temperature. This spike checks whether Open-Meteo's historical archive (ERA5 reanalysis) can fill
that gap. Tags: **[measured]** = seen in a live response on the date below; **[read]** = from documentation, not yet
checked against a live response.

## Findings

- **[measured] 2026-12-17.** `GET https://archive-api.open-meteo.com/v1/archive` with `latitude=12.97`, `longitude=77.59`,
  `start_date=1951-01-01`, `end_date=1951-01-10`, `daily=precipitation_sum,relative_humidity_2m_mean`, `timezone=UTC`
  returned HTTP 200 with daily values for every requested day.
- **[measured]** Units are `mm` (`precipitation_sum`) and `%` (`relative_humidity_2m_mean`), as reported in `daily_units`.
- **[measured]** A request starting 1950-01-01 also returned HTTP 200. The values were not inspected, so 1940 coverage
  is **[read]** only. The code stores from 1951, which is all the baseline needs.
- **[measured]** The response reports the grid point's elevation and a `timezone` of GMT with `utc_offset_seconds` 0.
  Day boundaries are UTC.
- **[read]** ERA5 is a reanalysis: a model that combines past observations. The grid cell is about 25 km (0.25°).
- **[read]** The archive lags real time by a few days. The ingest asks for data up to yesterday, and a month with a
  missing day is stored as a gap, never as a partial sum.

## Licence and limits

Read on 2026-12-17 from [terms](https://open-meteo.com/en/terms), [pricing](https://open-meteo.com/en/pricing) and
[licence](https://open-meteo.com/en/licence).

- **[read]** The free API is for non-commercial use: "Private or non-profit websites or apps that do not have
  subscriptions or advertising." Donations are allowed. This app is published by a person, free, without ads, so no
  paid plan is needed. **A company publishing it should email info@open-meteo.com first.** Adding ads or
  subscriptions would need a paid plan.
- **[read]** The data is CC BY 4.0. The app must credit Open-Meteo with a link next to any place the data is shown,
  link to the licence, and say that changes were made. `Era5Credit` in the mobile app does this.
- **[read]** Free limits: 600 calls a minute, 5,000 an hour, 10,000 a day.
- **[read]** A request for more than 2 weeks of one location counts as several calls, about one per 2 weeks. So one
  place from 1951 to today is about 1,950 calls.
- **[measured] 2026-12-17.** A full run of 42 places answered HTTP 429 after about three 1951-to-today requests
  within an hour.

## Backfill

One run uses at most 4,500 calls (`--max-calls`), so it backfills 2 places and defers the rest. Run it twice a day,
about 12 hours apart: 4 places a day, about 11 days for 42 places. A stored place only fetches its recent months.

## How the app uses it

- Monthly rain is the sum of the daily totals (mm). Monthly humidity is the mean of the daily means (%).
- A month needs every one of its days. Leading and trailing months without a value are dropped; gaps in the middle stay
  `NULL` (`provider_fill`).
- Yearly values need 12 complete months. The baseline needs at least 25 of the 30 years from 1951 to 1980, the same
  rule as the GISTEMP warming card.
- ERA5 is compared only with ERA5. NASA POWER values are never mixed in.

Code: `apps/api/src/providers/open-meteo-era5/`, `apps/api/src/modules/climate-data/ingestEra5.ts`, and the script
`tsx src/database/ingestEra5.ts`. Analysis: `apps/api/src/modules/climate-analysis/history.ts`.
