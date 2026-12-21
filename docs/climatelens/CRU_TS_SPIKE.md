# CRU TS spike: measured rain back to 1951

Why: the 1951–1980 comparison needs rain. NASA POWER starts in 1981, and ERA5 reanalysis (tried first, see
[OPEN_METEO_ERA5_SPIKE.md](OPEN_METEO_ERA5_SPIKE.md)) is weak before about 1979. CRU TS is built from rain
gauges. Tags: **[measured]** = seen in the real file; **[read]** = from CRU's pages.

## Findings (2026-12-17)

- **[read]** Latest version is CRU TS 4.10 (June 2026), with data to 2025. New versions come about once a year.
- **[read]** Files are public, no login:
  `https://crudata.uea.ac.uk/cru/data/hrg/cru_ts_4.10/cruts.2604091129.v4.10/pre/`. Decadal files are 25–60 MB
  gzipped.
- **[measured]** `cru_ts4.10.2021.2025.pre.dat.nc.gz` is NetCDF-3 classic, so `netcdfjs` reads it.
- **[measured]** `pre` is `float` (time, lat, lon) in `mm/month`, fill value about 9.97e36, on a 0.5° grid
  (lat −89.75 to 89.75, lon −179.75 to 179.75). `time` is `days since 1900-1-1`.
- **[measured]** `stn` (`int`, same shape) counts the gauges behind each value.

## Licence

- **[read]** Open Database License (ODbL) 1.0, with Database Contents License 1.0. Attribution and share-alike.
  Attribution: "Climatic Research Unit, University of East Anglia". Citation: Harris et al. (2020),
  <https://doi.org/10.1038/s41597-020-0453-3>.
- Our understanding, **not legal advice**: showing charts needs a notice, and a publicly used database made from CRU
  data (our stored rain rows) must itself be offered under ODbL. CRU's pages do not mention apps.

## How the app uses it

- Each place uses the nearest cell with data, at most 1° away (CRU is land only).
- Monthly totals from 1951. Yearly totals need 12 months; the baseline needs 25 of the 30 years, as for temperature.
- Where there are no gauges, CRU fills in the long-term average, which understates change. The ingest reports, per
  place, the baseline months with no gauge (`baselineMonthsWithoutGauges`).

## Updating

When CRU publishes a new version, change the version, folder and periods in
`apps/api/src/providers/cru-ts/datasets.ts`, then run `yarn workspace api ingest:cru`.

**[measured] 2026-12-18.** CRU's server often drops long downloads, and one lost file restarts the whole ingest. If
that happens, download the decadal files with `curl -C - -O <url>` (it resumes) and run
`yarn workspace api ingest:cru --from-dir=/path/to/the/files`.
