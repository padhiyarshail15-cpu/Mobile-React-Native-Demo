import { AppError } from '../../middleware/AppError';
import { NASA_POWER_START_YEAR } from '../../providers/nasa-power/datasets';

import { BASELINE_END_YEAR, BASELINE_START_YEAR } from './analysis';
import type { ClimateAnalysisRepository } from './climate-analysis.repository';
import type { CompareBody, TimeseriesQuery } from './climate-analysis.schemas';
import { compareSeries } from './compare';
import type { ClimateComparison } from './compare.types';
import { buildGlobalWarming } from './global-warming';
import type { GlobalWarming } from './global-warming.types';
import { buildIndicators, toSummary } from './indicators';
import type { ClimateIndicators, ClimateSummary } from './indicators.types';
import { buildMapMarkers } from './map-markers';
import type { MapMarkers } from './map-markers.types';
import { buildTimeseries } from './timeseries';
import type { ClimateTimeseries } from './timeseries.types';
import { buildWarming, RECENT_START_YEAR } from './warming';
import type { ClimateWarming } from './warming.types';

// How many years /compare covers when the caller does not say.
const COMPARE_DEFAULT_YEARS = 10;

// The stored data only changes when someone runs the monthly ingest, so an hour is plenty.
const MARKERS_TTL_MS = 60 * 60 * 1000;
const GLOBAL_TTL_MS = 60 * 60 * 1000;

export interface ClimateAnalysisService {
  indicators(locationId: number): Promise<ClimateIndicators>;
  summary(locationId: number): Promise<ClimateSummary>;
  timeseries(query: TimeseriesQuery): Promise<ClimateTimeseries>;
  compare(body: CompareBody): Promise<ClimateComparison>;
  mapMarkers(): Promise<MapMarkers>;
  warming(locationId: number): Promise<ClimateWarming>;
  globalWarming(): Promise<GlobalWarming>;
}

export function createClimateAnalysisService(
  repository: ClimateAnalysisRepository,
  now: () => Date = () => new Date()
): ClimateAnalysisService {
  async function load(locationId: number): Promise<ClimateIndicators> {
    const location = await repository.findLocation(locationId);
    if (!location) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location not found');
    }

    const [datasets, observations, retrieval] = await Promise.all([
      repository.listDatasets(),
      repository.monthlyObservations(locationId),
      repository.retrievalInfo(locationId),
    ]);

    return buildIndicators({ location, datasets, observations, retrieval });
  }

  // The years a request asks for, with the defaults filled in.
  function resolveRange(
    from: number,
    to: number
  ): { from: number; to: number } {
    if (from > to) {
      throw new AppError(
        400,
        'INVALID_RANGE',
        'from must be the same year or earlier than to'
      );
    }
    return { from, to };
  }

  async function timeseries(
    query: TimeseriesQuery
  ): Promise<ClimateTimeseries> {
    const { from, to } = resolveRange(
      query.from ?? NASA_POWER_START_YEAR,
      query.to ?? now().getUTCFullYear()
    );

    const location = await repository.findLocation(query.locationId);
    if (!location) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location not found');
    }

    // The baseline is always computed from 1991-2020, so those years are loaded even when
    // the caller asks for a shorter range. That keeps the baseline equal to /summary.
    const [datasets, months, retrieval] = await Promise.all([
      repository.listDatasets(),
      repository.monthlyObservationsForVariable(
        query.locationId,
        query.variable,
        Math.min(from, BASELINE_START_YEAR),
        Math.max(to, BASELINE_END_YEAR)
      ),
      repository.retrievalInfo(query.locationId),
    ]);

    return buildTimeseries({
      location,
      variable: query.variable,
      granularity: query.granularity,
      from,
      to,
      months,
      dataset: datasets.find(d => d.variable === query.variable),
      retrieval: retrieval.get(query.variable),
    });
  }

  // The marker list is the same for everyone, so one answer is kept and reused until it expires.
  let cachedMarkers: { value: MapMarkers; expiresAt: number } | null = null;

  async function warming(locationId: number): Promise<ClimateWarming> {
    const location = await repository.findLocation(locationId);
    if (!location) {
      throw new AppError(404, 'LOCATION_NOT_FOUND', 'Location not found');
    }

    const [gistemp, datasets, months, retrieval] = await Promise.all([
      repository.gistempObservations(locationId),
      repository.listDatasets(),
      repository.monthlyObservationsForVariable(
        locationId,
        'temperature',
        RECENT_START_YEAR,
        now().getUTCFullYear()
      ),
      repository.retrievalInfo(locationId),
    ]);

    return buildWarming({
      location,
      gistemp,
      temperature: {
        dataset: datasets.find(d => d.variable === 'temperature'),
        months,
        retrieval: retrieval.get('temperature'),
      },
    });
  }

  // The world series is the same for everyone, so it is cached like the markers.
  let cachedGlobal: { value: GlobalWarming; expiresAt: number } | null = null;

  async function globalWarming(): Promise<GlobalWarming> {
    const time = now().getTime();
    if (cachedGlobal && time < cachedGlobal.expiresAt) {
      return cachedGlobal.value;
    }
    const value = buildGlobalWarming(await repository.globalAnomalies());
    cachedGlobal = { value, expiresAt: time + GLOBAL_TTL_MS };
    return value;
  }

  return {
    indicators: load,
    globalWarming,
    async summary(locationId) {
      return toSummary(await load(locationId));
    },
    timeseries,
    warming,
    async mapMarkers() {
      const time = now().getTime();
      if (cachedMarkers && time < cachedMarkers.expiresAt) {
        return cachedMarkers.value;
      }
      const [places, datasets] = await Promise.all([
        repository.markerPlaces(),
        repository.listDatasets(),
      ]);
      const value = buildMapMarkers(
        places,
        datasets.find(d => d.variable === 'temperature')?.spatialResolution ??
          null
      );
      cachedMarkers = { value, expiresAt: time + MARKERS_TTL_MS };
      return value;
    },
    async compare(body) {
      // Ten years by default, ending this year; the current year is partial, so it shows as a gap.
      const to = body.to ?? now().getUTCFullYear();
      const { from } = resolveRange(
        body.from ??
          Math.max(to - COMPARE_DEFAULT_YEARS + 1, NASA_POWER_START_YEAR),
        to
      );

      const [idA, idB] = body.locationIds;
      const request = {
        variable: body.variable,
        granularity: 'year' as const,
        from,
        to,
      };
      const [a, b] = await Promise.all([
        timeseries({ locationId: idA, ...request }),
        timeseries({ locationId: idB, ...request }),
      ]);

      const result = compareSeries(body.variable, a, b);
      if (!result.ok) {
        throw new AppError(
          422,
          'INCOMPATIBLE_DATASETS',
          'These places cannot be compared fairly',
          result.reasons.map(message => ({ field: 'locationIds', message }))
        );
      }
      return result.comparison;
    },
  };
}
