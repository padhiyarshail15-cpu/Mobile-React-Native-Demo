# Comparing two places, and the map markers (W5D1)

W4 drew one place over time. W5 needs two new answers: **two places side by side**, and **one number per place for a
map**. This day adds both endpoints. Neither needs new data: every place already has its monthly values stored.

## Comparing two places

```
POST /api/v1/climate/compare   { "locationIds": [1, 2], "variable": "temperature", "from": 2020, "to": 2025 }
  routes        Zod on the JSON body: exactly two different ids, variable is one of three → 400
  service       from > to → 400 INVALID_RANGE
                load a yearly timeseries for place 1 and place 2 (the W4 code, in parallel)
                unknown place → 404
  compare.ts    pure: refuse if unfair (→ 422), else build rows, summaries, differences, takeaway
```

There is no new query. `compare` asks the existing `timeseries` function for each place and then compares the two
answers. A fix to the yearly maths therefore fixes the comparison too.

### Why POST, when it only reads?

The request carries a **list** of two ids, which is awkward in a query string. A POST body holds it cleanly. Nothing is
stored or changed, so repeating the same request is safe. The app calls it like a query (React Query's `useQuery`), so
it is cached and retried the same way as the other reads.

### "Never force a comparison"

`compareSeries` first looks for reasons the comparison would be unfair, and returns them instead of a result:

| Reason                              | Message (example)                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------- |
| A place has no data in the range    | `There is no precipitation data for Ahmedabad from 2023 to 2025.`                            |
| A place has an incomplete baseline  | `The 1991–2020 baseline for Ahmedabad is incomplete, so its temperature cannot be compared.` |
| The units differ                    | `The units differ: °C for Ahmedabad and °F for Mumbai.`                                      |
| The datasets differ                 | `The datasets differ: NASA POWER reanalysis for … and NASA POWER satellite_derived for …`    |
| The baseline periods differ         | `The baseline periods differ: 1991–2020 and 1981–2010.`                                      |
| The time steps differ               | `The two series do not use the same time step.`                                              |
| No year has a value for both places | `No year from 2024 to 2025 has a value for both places.`                                     |

The service turns the list into `422 INCOMPATIBLE_DATASETS`, with one `details` entry per reason. With today's data the
unit, dataset, period and time-step checks cannot fail, because every place comes from the same dataset. They are there
so a future second dataset cannot be compared with this one by accident.

### Differences that are disclosed, not blocked

Some differences do not make a comparison wrong, but the reader must know about them. They go in `differences`:

- **A representative point.** `Gujarat is shown by one representative point, not an average over the whole state.`
  Shown for every place that is not a city.
- **Different kinds of place.** `Ahmedabad is a city and Gujarat is a state, so the two places are not the same kind of area.`
- **Different grid sizes.** Not seen today, but checked.
- **Identical values.** If every compared year has exactly the same value for both places (and there are at least two
  years), they almost certainly sit in the same grid cell. Ahmedabad and Gujarat's capital are about 25 km apart, so they
  do: `Both places have the same value in every year compared. They probably fall in the same grid cell …`

The last one matters. NASA POWER stores one number per 0.5° × 0.625° cell (about 55 × 65 km). Two places in one cell are
not "equal", they are indistinguishable at this resolution, and the app should say so.

### The takeaway

Like the Home insight, it is a template filled with computed numbers. It never says why:

```
In 2025, the average temperature was 26.7 °C in Ahmedabad and 26.6 °C in Mumbai, about the same.
Compared with the 1991–2020 average for each place, Ahmedabad was 0.9 °C below average and Mumbai was close to average.
```

- The year is the **latest year with a value for both places**, not simply the last year asked for (the current year is
  partial and has no yearly value).
- "About the same" means closer than a fixed threshold: 0.25 °C, 10 mm of rain, 1 humidity point.
- Rain uses whole millimetres and `wetter` / `drier`. Humidity uses `more humid` / `less humid`, and its differences are in
  **percentage points**, because the difference between 86 % and 82 % is 4 points, not 4 %.
- A state or country is called `the representative point for Gujarat`, the same wording as the Home insight.

### The response, shortened

```json
{ "variable": "temperature", "unit": "°C", "baseline": { "period": "1991–2020" },
  "from": 2017, "to": 2026, "overlap": { "from": 2017, "to": 2025, "years": 9 },
  "locations": [ { "id": 1, "name": "Ahmedabad", "lat": 23.02, "lon": 72.57, "resolution": "0.5° latitude × 0.625° longitude grid cell", … }, … ],
  "points": [ { "period": "2025", "a": 26.731667, "b": 26.618333, "difference": -0.113334 },
              { "period": "2026", "a": null, "b": null, "difference": null } ],
  "summaries": [ { "locationId": 1, "baseline": 27.653583, "year": 2025, "value": 26.731667, "anomaly": -0.921916 }, … ],
  "differences": [], "takeaway": "…", "provenance": { … } }
```

`difference` is `b − a`. `a` and `b` are the first and second id you sent. A gap stays `null`, so a chart can break the
line instead of drawing a false zero.

## Map markers

```
GET /api/v1/climate/map-markers
  service       cached for an hour (the stored data only changes when the monthly ingest runs)
  repository    ONE query for every supported place
  map-markers   pure: for each place, the same analysis as /summary → last complete year, value, anomaly
```

One query instead of 42, because the map needs every place at once:

```sql
SELECT l.id, l.name, l.level, l.representative_note, l.lat, l.lon,
       EXTRACT(YEAR FROM o.period_start)::int  AS year,
       EXTRACT(MONTH FROM o.period_start)::int AS month,
       o.value
  FROM climate_observations o
  JOIN datasets d  ON d.id = o.dataset_id
  JOIN locations l ON l.id = o.location_id
 WHERE l.supported AND o.granularity = 'month' AND d.provider = $1 AND d.variable = 'temperature'
 ORDER BY l.id, o.period_start
```

It returns about 23,000 rows (42 places × 552 months). They arrive grouped by place and in time order, so the repository
collects each place's months in one pass, and `buildMapMarkers` runs the normal analysis on each.

Each marker carries `value` (the last complete year's mean) and `anomaly` (the difference from that place's own 1991–2020
mean). **The map colours by anomaly**, so a marker means "warmer or cooler than usual for this place", not "hot or cold",
which would just paint the tropics red. The answer is about 7 KB.

A place with no complete year or no complete baseline is left out, not drawn as zero. The `representativeNote` travels
with the marker, so the map card can say "one representative point, not an area average".

### Caching

The service keeps the finished answer for an hour (`MARKERS_TTL_MS`) using the injected clock, so a test can move time
forward. The route also sends `Cache-Control: public, max-age=3600`, so the app and any proxy may reuse it. After the
monthly ingest, the new numbers appear within an hour.

## Location now has `lat` and `lon`

`ClimateLocation` (inside every `/climate/*` answer) gained `lat` and `lon`: the point the numbers are for. Nothing was
removed, so the existing app keeps working.

## Testing

- `compare.test.ts`: pure. Rows and differences, each place's own baseline, the takeaway for temperature, rain and
  humidity (with dummy numbers worked out by hand), gaps, every disclosed difference, every refusal.
- `climate-analysis.routes.test.ts`: the HTTP shape, the default ten years, `422` with reasons, `404`, `400` for ten kinds
  of bad body, and the marker cache (one database read, then another only after the hour).
- `map-markers.test.ts`: pure. A partial final year is ignored; places without a baseline are left out.
- `climate-analysis.repository.test.ts`: the marker SQL's filters, ordering and the grouping of rows, with a fake database.

## Try it

```bash
curl -X POST http://localhost:4000/api/v1/climate/compare -H 'Content-Type: application/json' \
  -d '{"locationIds":[1,2],"variable":"temperature"}'
curl -X POST http://localhost:4000/api/v1/climate/compare -H 'Content-Type: application/json' \
  -d '{"locationIds":[1,19],"variable":"temperature"}'      # Ahmedabad vs Gujarat: identical, one grid cell
curl -X POST http://localhost:4000/api/v1/climate/compare -H 'Content-Type: application/json' \
  -d '{"locationIds":[1,1],"variable":"temperature"}'       # 400: must be two different places
curl http://localhost:4000/api/v1/climate/map-markers
```
