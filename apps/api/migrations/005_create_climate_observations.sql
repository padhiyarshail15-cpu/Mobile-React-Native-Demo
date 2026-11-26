-- One row per place, variable and month. Values come from the NASA POWER monthly API
-- (see docs/climatelens/NASA_POWER_SPIKE.md). Yearly numbers are computed from these rows
-- by the API, not stored, so a partial year never gets an invented annual value.
CREATE TABLE climate_observations (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  location_id      bigint      NOT NULL REFERENCES locations (id) ON DELETE CASCADE,
  -- A dataset says where the numbers come from (unit, source URL, licence, attribution).
  -- RESTRICT: a dataset that still has observations cannot be deleted by accident.
  dataset_id       bigint      NOT NULL REFERENCES datasets (id) ON DELETE RESTRICT,
  period_start     date        NOT NULL,
  granularity      text        NOT NULL CHECK (granularity IN ('month', 'year')),
  -- NULL means "the provider has no value". Never 0: a real 0 (no rain) is an answer, a gap is not.
  value            numeric,
  quality_flag     text        NOT NULL DEFAULT 'ok' CHECK (quality_flag IN ('ok', 'provider_fill')),
  -- Which version of the provider's API produced the number. NASA revises its archive over time.
  provider_version text        NOT NULL,
  retrieved_at     timestamptz NOT NULL,
  -- A value is NULL exactly when the provider reported its fill value (-999).
  CONSTRAINT climate_observations_value_matches_flag
    CHECK ((value IS NULL) = (quality_flag = 'provider_fill')),
  -- Months start on the 1st; years start on 1 January.
  CONSTRAINT climate_observations_period_start_aligned
    CHECK (
      (granularity = 'month' AND EXTRACT(DAY FROM period_start) = 1)
      OR (granularity = 'year' AND EXTRACT(DAY FROM period_start) = 1 AND EXTRACT(MONTH FROM period_start) = 1)
    ),
  -- Re-running the ingestion updates a row instead of adding a duplicate. This index also serves
  -- "one location, one variable, a range of months" lookups, because the key starts with those columns.
  UNIQUE (location_id, dataset_id, period_start, granularity)
);

-- Only our backend reads this table; RLS with no policies keeps Supabase's public API out.
ALTER TABLE climate_observations ENABLE ROW LEVEL SECURITY;
