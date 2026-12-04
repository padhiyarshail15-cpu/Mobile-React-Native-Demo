-- NASA GISTEMP v4 publishes temperature ANOMALIES (difference from the 1951-1980 average), not
-- temperatures. They get their own variable name so no query can mistake them for degrees Celsius.
-- See docs/climatelens/GISTEMP_SPIKE.md. The constraint name is the one Postgres generated for the
-- inline CHECK in 002.
ALTER TABLE datasets DROP CONSTRAINT datasets_variable_check;

ALTER TABLE datasets ADD CONSTRAINT datasets_variable_check
  CHECK (variable IN ('temperature', 'precipitation', 'humidity', 'wind', 'solar', 'temperature_anomaly'));
