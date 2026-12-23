import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

import type { Logger } from '../../config/logger';
import { AppError } from '../../middleware/AppError';
import { NASA_POWER_VARIABLES } from '../../providers/nasa-power/datasets';
import type { ClimateAnalysisService } from '../climate-analysis/climate-analysis.service';
import { COMPARE_VARIABLES } from '../climate-analysis/compare.types';
import type { LocationsService } from '../locations/locations.service';

import { IMPACT_NOTES, IMPACT_TOPICS } from './impact-notes';
import type { SourceRegistry } from './sources';

export interface ToolDependencies {
  locations: LocationsService;
  climate: ClimateAnalysisService;
  logger: Logger;
}

const HISTORY_POINT_LIMIT = 10;

const roundTo = (value: number, digits: number) => {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
};

const roundOrNull = (value: number | null, digits: number) =>
  value === null ? null : roundTo(value, digits);

const variableNames = NASA_POWER_VARIABLES.map(item => item.variable);
const locationId = z.number().int().positive();
const year = z.number().int().min(1951).max(2100);

export function createAssistantTools(
  { locations, climate, logger }: ToolDependencies,
  sources: SourceRegistry
) {
  // A thrown error goes back to the model as a failed tool result, so only
  // messages we wrote on purpose may pass through.
  const safely = async (run: () => Promise<string>) => {
    try {
      return await run();
    } catch (error) {
      if (error instanceof AppError) throw new Error(error.message);
      logger.error({ err: error }, 'Assistant tool failed');
      throw new Error('This data is not available right now');
    }
  };

  return [
    betaZodTool({
      name: 'find_location',
      description:
        'Find supported places by name. Call this when the user names a place, to get its id.',
      inputSchema: z.object({ query: z.string().min(2).max(100) }),
      run: ({ query }) =>
        safely(async () => {
          const found = await locations.search({ q: query, limit: 5 });
          return JSON.stringify(
            found.map(({ id, name, level, admin1, countryCode }) => ({
              id,
              name,
              level,
              admin1,
              countryCode,
            }))
          );
        }),
    }),

    betaZodTool({
      name: 'get_local_warming',
      description:
        'How much warmer a place is in the recent years than in 1951-1980. These are the figures on the Home screen.',
      inputSchema: z.object({ locationId }),
      run: input =>
        safely(async () => {
          const warming = await climate.warming(input.locationId);
          const { change, baseline, recent, provenance, location } = warming;
          if (
            !warming.available ||
            change === null ||
            !baseline ||
            !recent ||
            !provenance.change
          ) {
            return JSON.stringify({
              place: location.name,
              available: false,
              reason: warming.reason,
            });
          }
          // Rounded the same way as the Home card, so the chat and the card agree.
          const changeC = roundTo(change, 1);
          const recentC = roundOrNull(recent.value, 1);
          const earlierC =
            recentC === null ? null : roundTo(recentC - changeC, 1);
          return sources.addData(
            {
              title: `Warming in ${location.name}: ${recent.label} vs ${baseline.label}`,
              sourceName: provenance.temperature
                ? `${provenance.change.sourceName} and ${provenance.temperature.sourceName}`
                : provenance.change.sourceName,
              sourceUrl: provenance.change.sourceUrl,
            },
            {
              place: location.name,
              changeC,
              earlierPeriod: baseline.label,
              earlierTemperatureC: earlierC,
              earlierIsEstimated: true,
              recentPeriod: recent.label,
              recentTemperatureC: recentC,
              method: warming.method,
            }
          );
        }),
    }),

    betaZodTool({
      name: 'get_history',
      description:
        'Yearly values and the trend per decade for one variable at a place. Temperature and precipitation are compared with 1951-1980; humidity, wind and solar with 1991-2020. Defaults to the last 10 full years.',
      inputSchema: z.object({
        locationId,
        variable: z.enum(variableNames),
        from: year.optional(),
        to: year.optional(),
      }),
      run: input =>
        safely(async () => {
          const history = await climate.history({
            locationId: input.locationId,
            from: input.from,
            to: input.to,
          });
          const result = history.variables[input.variable];
          const { summary, trend, provenance, baseline } = result;
          if (!result.available || !provenance) {
            return JSON.stringify({ available: false, reason: result.reason });
          }
          const extreme = (point: { year: number; anomaly: number }) => ({
            year: point.year,
            difference: roundTo(point.anomaly, 1),
          });
          return sources.addData(
            {
              title: `${input.variable} history for ${history.location.name}`,
              sourceName: provenance.sourceName,
              sourceUrl: provenance.sourceUrl,
            },
            {
              place: history.location.name,
              variable: input.variable,
              unit: result.unit,
              comparedWith: baseline?.period,
              range: history.range,
              summary: summary && {
                years: summary.years,
                meanDifference: roundTo(summary.meanAnomaly, 1),
                highest: extreme(summary.highest),
                lowest: extreme(summary.lowest),
                latest: extreme(summary.latest),
              },
              trend: trend && {
                perDecade: roundTo(trend.perDecade, 2),
                fromYear: trend.fromYear,
                toYear: trend.toYear,
              },
              latestYears: result.points
                .slice(-HISTORY_POINT_LIMIT)
                .map(point => ({
                  year: point.year,
                  value: roundOrNull(point.value, 1),
                  difference: roundOrNull(point.anomaly, 1),
                })),
            }
          );
        }),
    }),

    betaZodTool({
      name: 'compare_locations',
      description:
        'Compare two places over the recent years. Each place is compared with its own 1991-2020 average, which is NOT the 1951-1980 baseline of the other tools.',
      inputSchema: z.object({
        firstLocationId: locationId,
        secondLocationId: locationId,
        variable: z.enum(COMPARE_VARIABLES),
      }),
      run: input =>
        safely(async () => {
          const comparison = await climate.compare({
            locationIds: [input.firstLocationId, input.secondLocationId],
            variable: input.variable,
          });
          const [first, second] = comparison.locations;
          return sources.addData(
            {
              title: `${input.variable}: ${first.name} and ${second.name}`,
              sourceName: comparison.provenance.sourceName,
              sourceUrl: comparison.provenance.sourceUrl,
            },
            {
              places: [first.name, second.name],
              unit: comparison.unit,
              comparedWith: comparison.baseline.period,
              overlap: comparison.overlap,
              latest: comparison.summaries.map((item, index) => ({
                place: comparison.locations[index]?.name,
                year: item.year,
                value: roundTo(item.value, 1),
                usualValue: roundTo(item.baseline, 1),
                difference: roundTo(item.anomaly, 1),
              })),
              takeaway: comparison.takeaway,
              differences: comparison.differences,
            }
          );
        }),
    }),

    betaZodTool({
      name: 'get_global_warming',
      description:
        'How much warmer the whole world is than before industry (1850-1900), with the Paris limits. Also gives the 1951-1980 figure, to compare with a local one.',
      inputSchema: z.object({}),
      run: () =>
        safely(async () => {
          const world = await climate.globalWarming();
          const { latest, recentMean, offset, provenance } = world;
          if (
            !world.available ||
            !latest ||
            !recentMean ||
            offset === null ||
            !provenance
          ) {
            return JSON.stringify({ available: false, reason: world.reason });
          }
          return sources.addData(
            {
              title: 'Global warming since 1850-1900',
              sourceName: provenance.sourceName,
              sourceUrl: provenance.sourceUrl,
            },
            {
              baseline: world.baseline,
              latest: { year: latest.year, C: roundTo(latest.value, 2) },
              recentAverage: {
                years: recentMean.label,
                C: roundTo(recentMean.value, 2),
                comparedWith1951To1980C: roundTo(recentMean.value - offset, 2),
              },
              parisLimitsC: world.thresholds,
            }
          );
        }),
    }),

    betaZodTool({
      name: 'get_impact_notes',
      description:
        'Sourced notes on what warming means for people. Call this for any question about daily life, health, food, water, survival or what to do.',
      inputSchema: z.object({
        topics: z.array(z.enum(IMPACT_TOPICS)).min(1).max(4),
      }),
      run: ({ topics }) => {
        const notes = IMPACT_NOTES.filter(note => topics.includes(note.topic));
        for (const note of notes) {
          const [primary] = note.sources;
          sources.addNote(
            {
              id: note.id,
              kind: 'impact',
              title: note.title,
              sourceName: primary.name,
              sourceUrl: primary.url,
            },
            note.summary
          );
        }
        return JSON.stringify(
          notes.map(note => ({
            sourceId: note.id,
            title: note.title,
            summary: note.summary,
          }))
        );
      },
    }),
  ];
}
