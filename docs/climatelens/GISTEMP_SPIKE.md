# NASA GISTEMP spike (2026-12-03): a 1951–1980 baseline for "how much warmer is it here?"

The Home screen shows how much a place has warmed: the **1951–1980** average against **the last 10 full
years** (the period moves forward each January; it was 2011 to the last full year until 2026-12). NASA POWER, our main source, starts in 1981, so it cannot give 1951–1980. NASA's **GISTEMP v4** (GISS Surface
Temperature Analysis) can: its anomalies are measured against exactly 1951–1980. Everything below was read on the GISS
site or measured in the files on 2026-12-03.

## 1. What GISTEMP publishes

- Monthly **anomalies** (differences from the 1951–1980 mean of the same grid cell), from 1880. **Not temperatures.**
- Gridded NetCDF files under `https://data.giss.nasa.gov/pub/gistemp/`, updated about the 10th of each month. No API
  key, no request queue: one file holds every place.

| File                               | Contents                                   | Size (gz) | Used for                      |
| ---------------------------------- | ------------------------------------------ | --------- | ----------------------------- |
| `gistemp250_GHCNv4.nc.gz`          | land stations only, 250 km smoothing       | 11.5 MB   | first choice (more local)     |
| `gistemp1200_GHCNv4_ERSSTv5.nc.gz` | land + ocean (ERSST v5), 1200 km smoothing | 25.9 MB   | fallback when 250 km has gaps |

## 2. File format (measured)

- **NetCDF3 classic** (magic bytes `CDF\x01`), so the pure-JavaScript `netcdfjs` can read it. No native code, no Python.
- Dimensions `lat = 90`, `lon = 180`, `time = 1762` (record dimension), `nv = 2`. Cells are 2° wide, centres at ±89 and
  ±179 (odd degrees).
- `time`: `days since 1800-01-01 00:00:00`, one value per month (mid-month), consecutive.
- `tempanomaly(time, lat, lon)`: `short`, `units = "K"`, `scale_factor = 0.01` (a float32, 0.0099999998),
  `_FillValue = 32767`. **netcdfjs does not apply either**, so the reader multiplies and treats 32767 as missing. A
  difference of 1 K is a difference of 1 °C.
- Decoding the whole variable would create about 28 million JavaScript numbers (300 MB+). The reader uses netcdfjs
  only for the header and reads the two bytes of each needed cell straight from the buffer: about 0.1 s per file.

## 3. Coverage near our places (2011–2025 rise vs 1951–1980)

Years counted only when all 12 months exist.

| Place     | 250 km: baseline years, rise | 1200 km: baseline years, rise |
| --------- | ---------------------------- | ----------------------------- |
| Bengaluru | 30, +0.93                    | 30, +0.85                     |
| Ahmedabad | 27, +0.55                    | 30, +0.68                     |
| Kochi     | 30, +0.95                    | 30, +0.86                     |
| London    | 30, +1.36                    | 30, +1.74                     |
| Lagos     | 30, +1.28                    | 30, +1.02                     |
| Singapore | 30, +1.14                    | 30, +0.81                     |
| Dubai     | 27, +1.24                    | 30, +1.59                     |
| São Paulo | 27, +1.58                    | 30, +1.28                     |

Across all 42 places the 250 km series of Mumbai, Pune, Maharashtra (they share a cell) and Surat start after 1955, so
they fall back to 1200 km. Cairo's 250 km cell lacks 2024–2025, so its recent period is 2011–2023 (10 years).

## 4. Network quirk

GISS **closes the connection** on requests that carry Node's default User-Agent (`fetch failed … other side closed`),
while curl works. The client sends `User-Agent: ClimateLens/0.1 (+repo URL)`. Large downloads can also be cut off
half way (`terminated`), so reading the body is retried like a failed connection.

## 5. Licence and citation

NASA data, free to use. GISS asks to cite the webpage with the access date and the latest paper:

> GISTEMP Team, 2026: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space
> Studies. Dataset accessed 20YY-MM-DD at https://data.giss.nasa.gov/gistemp/.
>
> Lenssen, N., G.A. Schmidt, M. Hendrickson, P. Jacobs, M. Menne, and R. Ruedy, 2024: A GISTEMPv4 observational
> uncertainty ensemble. J. Geophys. Res. Atmos., 129, no. 17, e2023JD040179, doi:10.1029/2023JD040179.

Where space is short: "NASA GISS/GISTEMP". The app shows both citations (with the date we downloaded the data) in the ⓘ
sheet on the warming card.

## 6. Decisions

1. **The rise comes only from GISTEMP**: mean yearly anomaly of the recent years minus that of the baseline years,
   complete years only, one dataset, so nothing is mixed into the difference.
2. **Temperatures (hybrid)**: the recent value is the real NASA POWER mean over the **same** recent years (both datasets
   must have the year). The 1951–1980 value is `recent − rise` and is labelled an **estimate** ("≈" in the app). GISS
   itself suggests adding a climatology to its anomalies to get absolute temperatures. The two grids differ (POWER
   0.5° × 0.625°, GISTEMP 2°), which the ⓘ sheet states.
3. **Grid choice**: 250 km first; 1200 km when 250 km has fewer than **25 of 30** complete baseline years or fewer
   than **10** complete recent years. The grid used is in the response.
4. **Rounding**: the API keeps six decimals. The app rounds the recent value and the rise to 0.1 once, then shows the
   earlier value as their difference, so the card always adds up.
5. **Wording**: local warming is not the Paris 1.5 °C / 2 °C limit, which is a global average against 1850–1900. The
   card never suggests a place "crossed 1.5 °C"; the ⓘ sheet explains the difference.
6. **Storage**: migration 006 adds the variable `temperature_anomaly`; rows live in `climate_observations` under the
   provider `NASA GISS`. Every NASA POWER query filters on its own provider, so the two never mix.

## 7. The world against pre-industrial (added 2026-12-04)

The Home screen also shows how much the **whole world** has warmed against **1850–1900**, the baseline of the Paris
Agreement's 1.5 °C and 2 °C limits.

- Source: `https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv` (13 KB). The first line is
  `Land-Ocean: Global Means`, then `Year,Jan,…,Dec,J-D,D-N,DJF,MAM,JJA,SON`. The values are anomalies against
  1951–1980 from 1880, and `***` means "no value yet" (2026's J-D, for example). A copy is kept in
  `providers/gistemp/fixtures/` for tests.
- **Shifting to 1850–1900** follows the GISS FAQ ("How can I estimate the anomaly with respect to the 'pre-industrial'
  (1850-1900) period?"):
  - Move to 1880–1899 using GISTEMP itself.
  - Subtract **0.038 °C**: other records that reach back to 1850 show 1850–1900 was slightly warmer than 1880–1899.
  - So `offset = −mean(J-D 1880–1899) − 0.038`. It is computed from the file on every request, so it follows GISS
    revisions.
- Measured on 2026-12-04:
  - The 1880–1899 mean is −0.2245 °C, so the **offset is 0.1865 °C**. GISS quotes "~0.19 °C as of Jan 2025".
  - Check: 2024 = 1.28 + 0.1865 = **1.47 °C**, NASA's announced figure.
  - 2025 is **1.38 °C**.
  - The 2016–2025 average is **1.20 °C**, which is 0.30 °C below 1.5 °C.
- **This is a global number.** It is never added to a place's numbers: the offset belongs to the global series, and
  station records before 1950 are sparse near most of our places.
- **Single years versus the Paris limits:** the limits refer to long-term (about 20-year) averages. The app shows the
  10-year average next to the latest year and says so on the card.
- Storage: migration 007 adds `global_temperature_anomalies` (complete years only, relative to 1951–1980).
  `ingest:gistemp` fills it, and `GET /climate/global-warming` converts it.
