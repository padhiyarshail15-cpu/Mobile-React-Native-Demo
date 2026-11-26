-- Solar comes from satellite observations turned into surface values by radiative-transfer
-- models. That is neither 'observed' (a direct measurement at the place) nor 'reanalysis'
-- (a weather model), so it gets its own honest label. See docs/climatelens/NASA_POWER_SPIKE.md.
-- The constraint name is the one Postgres generated for the inline CHECK in 002.
ALTER TABLE datasets DROP CONSTRAINT datasets_data_type_check;

ALTER TABLE datasets ADD CONSTRAINT datasets_data_type_check
  CHECK (data_type IN ('observed', 'reanalysis', 'satellite_derived', 'projection'));
