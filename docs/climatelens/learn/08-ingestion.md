# Ingestion: from NASA's JSON to rows we trust (W3D2)

**Ingestion** means fetching data from somewhere else once, cleaning it, and storing it in our own database. This note
walks through the pieces we built, in the order the data flows.

```
yarn workspace api ingest
  └─ ingestClimate            for each of the 42 locations, one at a time
      ├─ client.fetchMonthly   HTTP to NASA: throttle, retry, current-year end
      ├─ schema (Zod)          is it the shape we rely on?
      ├─ normaliseMonthly      skip YYYY13, -999 → NULL, check units, trim the ends
      └─ upsertObservations    5 variables in ONE transaction → climate_observations
```

Each box lives in its own file, and each has its own tests. The tests use the saved NASA responses in `fixtures/`, so
none of them calls NASA.

## 1. The client: being a polite, resilient guest

NASA publishes no rate limit, so the client assumes the strictest sensible behaviour:

- **Throttle.** At least 1.1 seconds between requests, and never two at once. Retries go through the same throttle.
- **Retry only what is temporary.** HTTP 429 (slow down), 5xx (their server hiccup), a network failure and a timeout
  are retried up to 3 times, waiting 2 s, 4 s, then 8 s (**exponential backoff**: each wait doubles, so a struggling
  server gets breathing room). If NASA sends a `Retry-After` header we obey it, capped at 60 s.
- **Never retry what cannot improve.** A 422 means "your request is wrong". Sending it again gives the same answer.
  The one exception is "end date out of range": we ask for the current year, so we step back one year once.
- **The end year comes from the clock.** `new Date().getUTCFullYear()`, never a typed-in year. The tests move the fake
  clock to 2031 and check that the request moves with it.

**Injected time.** The client takes `sleep` and `now` as options. In production they are the real `setTimeout` and the
real clock. In tests they are fakes that move a pretend clock forward instantly, so a test can check "waited exactly
2 s, then 4 s" in a few milliseconds. This is dependency injection again, applied to time.

## 2. The schema: one check at the boundary

`schema.ts` is a Zod schema for the parts of NASA's response we use. Anything else is rejected with an error that names
the **path** of the problem (`properties.parameter`), never the content. After this check, the rest of the code can
trust the types, as with the request validation in the locations API.

## 3. The normaliser: the rules from the spike, as code

| Rule                                                       | Why                                                                              |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------- |
| skip `YYYY13`                                              | it is the annual value, not a month                                              |
| `-999` → `null` (a real `0` stays `0`)                     | a gap is not "zero rain"                                                         |
| check every unit against `datasets.ts`                     | a silent unit change would store wrong numbers                                   |
| drop months before the first and after the last real value | solar before 1984 and not-yet-published months are not "gaps", they do not exist |
| keep `null` for a gap in the middle                        | that one is a real hole in the history                                           |
| report the latest real month per variable                  | solar and weather end on different months                                        |

`datasets.ts` is the single list of "what we ask for": NASA's parameter names, units, data types, grid sizes and
limitations. The normaliser checks units against it, and the `datasets` rows are written from it, so they can never
disagree.

## 4. Writing to the database

**One statement per series.** Instead of 540 `INSERT`s for 45 years of one variable, we send two arrays (dates and
values) and let Postgres turn them back into rows:

```sql
INSERT INTO climate_observations (...)
SELECT $1, $2, m.period_start, 'month', m.value, CASE WHEN m.value IS NULL THEN 'provider_fill' ELSE 'ok' END, ...
FROM unnest($3::date[], $4::numeric[]) AS m(period_start, value)
ON CONFLICT (location_id, dataset_id, period_start, granularity) DO UPDATE SET value = EXCLUDED.value, ...
```

**Upsert = update or insert.** `ON CONFLICT ... DO UPDATE` is what makes the run **idempotent**: running it twice gives
the same table as running it once. That matters because NASA revises recent months, so a monthly refresh has to
overwrite old values, not add duplicates. We checked it for real: after re-ingesting two places, the table still had
exactly 113,862 rows (42 places × 2,711).

**A transaction per location.** All five variables are saved together, or none are. A failure halfway rolls back, so
we never store a location with temperature but no rain.

**The table says no, too.** `climate_observations` has CHECK constraints: a value is `NULL` exactly when its flag is
`provider_fill`; a month must start on the 1st; the combination (location, dataset, month, granularity) is unique.
Even a bug in our code cannot store a contradictory row, and `climate.repository.integration.test.ts` proves it by
trying to.

## 5. Failing sensibly

- A problem with **one place** (a network blip) is recorded and the run continues.
- A **systemic** problem stops the run: a unit changed, the format changed, or NASA keeps answering 429. These would
  hit every place, and continuing would send 40 more doomed requests to someone else's server.
- `--dry-run` fetches and checks but writes nothing. `--resume` skips places ingested in the last 12 hours, to continue
  an interrupted run. The exit code is 1 if anything failed, so a scheduler can notice.

## Things the real run taught us

- **The "latest month" moved while we worked.** On 25 Nov the newest weather month was September. On 26 Nov it was
  October. A fixed date would have been wrong within a day; reading it from the data is right.
- **Solar still ends in July**, four months behind. So "data to ..." has to be stated per variable.
- **Ahmedabad and Gujarat are identical in all 550 months**, while Ahmedabad and Mumbai differ in all 550. Two places
  in one NASA grid cell share their numbers. The Compare screen (Week 5) has to say so.
- **The whole dataset is small.** 113,862 rows took 18 MB of the 500 MB free database, and 73 seconds to download.
- **Rainfall and temperature agree with NASA's own annual figures** when computed from our rows (26.81 °C and 981 mm for
  Ahmedabad 2020), so the pipeline has not distorted anything.

## Try it

- `yarn workspace api ingest --only=Pune --dry-run`, then the same without `--dry-run`, then again: the row count must
  not change. Check with `SELECT count(*) FROM climate_observations;` in the Supabase SQL Editor.
- Run this in the SQL Editor to see the data you now own:
  ```sql
  SELECT extract(year FROM period_start)::int AS year, round(avg(value), 2) AS mean_temp_c, count(value) AS months
  FROM climate_observations o
  JOIN datasets d ON d.id = o.dataset_id AND d.variable = 'temperature'
  JOIN locations l ON l.id = o.location_id AND l.name = 'Ahmedabad' AND l.level = 'city'
  GROUP BY year ORDER BY year DESC LIMIT 5;
  ```
  The `months` column is 12 for finished years and 10 for 2026. That is the partial-year problem, visible in SQL.
- Exercise: in `normalise.test.ts`, add a test where one month in the middle of the data is `-999`. What does the
  stored row look like, and which `quality_flag` does it get?
