# A time series for one variable (W4D1)

W3 answered "how does this place compare with usual?" with one set of numbers. W4 needs the **shape over time**: one
point per year or per month, so a chart can draw it. W4D1 adds one endpoint for that.

```
GET /api/v1/climate/timeseries?locationId=1&variable=temperature&granularity=year&from=2000&to=2026
  routes        Zod: variable, granularity, from, to, locationId → 400 if any is wrong
  service       from > to → 400 INVALID_RANGE (no database call)
                location exists? no → 404
                load 3 things in parallel
  repository    location, monthly rows for ONE variable inside the range, datasets, download info
  timeseries    pure: rows in → points, stats, baseline and provenance out
    └─ analysis   the same baseline the summary uses (analyseVariable)
```

## Same numbers as the summary

The baseline is not calculated a second way. `timeseries.ts` calls `analyseVariable` from `analysis.ts`, the function
`/climate/summary` uses. So a chart's baseline line can never disagree with the Home number. The provenance block is
also shared: `buildProvenance` was moved out of `indicators.ts` so both endpoints build it the same way.

## Yearly points

A year is only a fair average when all 12 months exist. So:

| Months with data | `status`  | `value`                   |
| ---------------- | --------- | ------------------------- |
| 12 of 12         | `ok`      | the annual value          |
| 1 to 11          | `partial` | `null` (no invented mean) |
| 0                | `missing` | `null`                    |

`completeness` is the percentage of the year's 12 months that have data (10 of 12 → `83`), so the app can show "10 of 12
months" instead of a misleading average. The current year is normally `partial` until December is in.

Precipitation is a **total**, so it uses `mm/day × days in month` for each month. Temperature, humidity, wind and solar
use the mean of the months.

## Monthly points

A month point uses the same formula with one month. Each point still carries `status`, so a gap in the data appears as
a `missing` point rather than being skipped. This keeps the x-axis continuous.

## The monthly baseline

The annual baseline (one number) is the wrong yardstick for a single month: Ahmedabad's July is 29.8 °C and its May is
35.0 °C, so both would be compared with 27.7 °C. For a monthly series the response therefore also carries
`baseline.monthly`, twelve entries (`month` 1 to 12) that each hold that calendar month's mean over 1991–2020. For
precipitation it is the mean monthly total in mm (July about 273 mm, January about 1 mm).

```json
"baseline": { "period": "1991–2020", "value": 27.653583, "years": 30,
              "monthly": [ { "month": 1, "value": 20.159333 }, { "month": 2, "value": 23.175333 }, … ] }
```

- It needs no extra query. The 1991–2020 rows are already loaded for the annual baseline, and `monthlyBaseline` in
  `timeseries.ts` averages them by month.
- It exists only when the annual baseline exists. That already requires every month of every baseline year, so no month
  can be missing and no entry is ever `null`.
- Yearly series get `monthly: null`, so the field is always present and easy to check.
- The mean of the twelve monthly baselines equals the annual baseline for temperature, humidity, wind and solar. For
  precipitation the twelve totals add up to the annual total (729.956 mm for Ahmedabad).

## The range query

The repository reads only the requested range, filtered in SQL:

```sql
AND o.period_start >= make_date($4::int, 1, 1)
AND o.period_start <  make_date($5::int + 1, 1, 1)
```

`make_date` builds a real date from the year, so the filter compares dates, not text. The unique index on
`(location_id, dataset_id, period_start, granularity)` covers this lookup, so the database reads only the rows it needs.
The baseline needs 1991–2020, so the service widens the loaded range to `min(from, 1991)` .. `max(to, 2020)`. The
points are still limited to what was asked for.

## Defaults and limits

| Parameter     | Default          | Rule                                     |
| ------------- | ---------------- | ---------------------------------------- |
| `granularity` | `year`           | `month` or `year`                        |
| `from`        | 1981             | start of NASA POWER; 4 digits, 1981–2100 |
| `to`          | current UTC year | 4 digits, 1981–2100                      |

`to` is allowed past the data. Those years come back as `missing`, which is honest: the app can show that the data does
not exist yet. The clock is injected (`now = () => new Date()`), so tests can fix the current year.

## Testing

- `timeseries.test.ts`: pure tests (complete, partial and missing years; precipitation totals; stats skip `null`;
  provenance period = the real months inside the range; the monthly baseline per calendar month, including leap-year
  February for rain, `null` on yearly series, and no baseline when a baseline year is incomplete).
- `climate-analysis.routes.test.ts`: the HTTP shape, defaults, 404, `INVALID_RANGE` and each 400 case.
- `climate-analysis.repository.test.ts`: the SQL filters and parameter order, with a fake database.

No test needs the network or a real database, so they run in about a second.

## Try it

```bash
curl "https://climatelens-api-3u72.onrender.com/api/v1/climate/timeseries?locationId=1&variable=temperature&from=2020&to=2026"
curl "https://climatelens-api-3u72.onrender.com/api/v1/climate/timeseries?locationId=1&variable=precipitation&granularity=month&from=2024&to=2024"
curl "https://climatelens-api-3u72.onrender.com/api/v1/climate/timeseries?locationId=1&variable=temperature&from=2026&to=2020"   # 400 INVALID_RANGE
```
