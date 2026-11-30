# Showing real climate data in the app (W3D4)

Until now Home showed one hard-coded sample. W3D4 replaces it with the two endpoints built in W3D3. The app does no
climate maths: the server sends finished numbers and the app **formats and shows** them.

## The data path

```
Home / Location Details  →  useClimateSummaryQuery(id)  →  getClimateSummary(id)  →  GET /climate/summary?locationId=
                         →  useClimateIndicatorsQuery(id) → getClimateIndicators(id) → GET /climate/indicators?locationId=
```

| Layer        | File                                       | Job                                              |
| ------------ | ------------------------------------------ | ------------------------------------------------ |
| Types        | `features/climate/types.ts`                | The shape of the API response, written once      |
| Service      | `features/climate/climateService.ts`       | One `apiGet` call each; unwraps `{ data, meta }` |
| Hooks        | `features/climate/queries.ts`              | React Query: cache, loading, error, retry        |
| Presentation | `features/climate/present.ts`, `format.ts` | Turn a number into the text on screen            |
| Components   | `features/climate/components/`             | Cards, tiles, the three tabs, the source panel   |

The location id is part of the query key (`['climate', 'summary', 1]`), so each place has its own cache entry and going
back to a place you already opened is instant.

## When no place is chosen

The query has `enabled: locationId !== null`. With nothing selected, no request is sent and Home shows
**"Choose a location"**. Showing a default city would mean showing numbers for a place the user never picked.

## Rules the screens follow

- **Unavailable is not zero.** `available: false`, or no `current` period, prints "Unavailable" and the reason text.
  A real `0 mm` (a dry January) is still printed as `0 mm`.
- **Every tile names its period.** Weather ends in October 2026, solar in July 2026 (it lags about 4 months). Putting
  "Jan–Jul 2026" under the solar number stops a reader assuming all tiles cover the same months.
- **Rounding is half-up.** `(27.65).toFixed(1)` is `"27.6"` because 27.65 cannot be stored exactly in binary. The
  formatter uses `Math.round(value * 10) / 10`, so it reads 27.7. It also never prints `−0.0`.
- **Anomalies keep more digits for small quantities.** Wind and solar move by hundredths, so one digit would turn
  `+0.04` into `0.0`.
- **The insight sentence comes from the server.** The app never builds a sentence about climate itself.

## Location Details

A native-stack screen (`LocationDetails`, param `locationId`) above the tabs, opened from the Home chip.

| Tab      | Shows                                                                                      | From                                |
| -------- | ------------------------------------------------------------------------------------------ | ----------------------------------- |
| Overview | Temperature card, insight, rain / humidity / wind / solar tiles with anomaly               | `current`                           |
| History  | Last complete year with highest and lowest month, trend per decade and how it was computed | `lastCompleteYear`, `trend`         |
| Metrics  | Current, baseline and data range per variable, then a **source panel**                     | `current`, `baseline`, `provenance` |

The source panel (`SourceBadge`) shows who made the number, the variable and its unit, the period, the baseline, the
grid-cell resolution, when we downloaded it, the limitations and the attribution NASA asks for.

## Testing with real responses

`src/test-utils/fixtures/ahmedabad-*.json` are real API responses (30 Nov 2026). Tests mock only `climateService`, so
the screens, hooks and formatters run for real against realistic data. `withUnavailable()` makes a copy where one
variable has no data, to test the empty states.
