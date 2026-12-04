-- NASA GISTEMP's global mean (Land-Ocean Temperature Index), one value per year, relative to 1951-1980.
-- It belongs to no location, so it gets its own small table instead of climate_observations.
-- Only complete years are stored; the API converts them to the 1850-1900 baseline (docs/climatelens/GISTEMP_SPIKE.md).
CREATE TABLE global_temperature_anomalies (
  dataset_id       bigint      NOT NULL REFERENCES datasets (id) ON DELETE RESTRICT,
  year             int         NOT NULL CHECK (year BETWEEN 1850 AND 2200),
  value            numeric     NOT NULL,
  provider_version text        NOT NULL,
  retrieved_at     timestamptz NOT NULL,
  PRIMARY KEY (dataset_id, year)
);

-- Only our backend reads this table; RLS with no policies keeps Supabase's public API out.
ALTER TABLE global_temperature_anomalies ENABLE ROW LEVEL SECURITY;
