import {
  NASA_POWER_VARIABLES,
  type ClimateVariable,
  type NasaPowerVariable,
} from './datasets';
import { NasaPowerError } from './errors';
import type { PowerMonthlyResponse } from './schema';

export interface MonthlyObservation {
  // First day of the month, YYYY-MM-DD.
  periodStart: string;
  // null = NASA has no value for this month (its -999 fill value). Never 0.
  value: number | null;
}

export interface NormalisedSeries {
  variable: ClimateVariable;
  parameter: string;
  unit: string;
  observations: MonthlyObservation[];
  // First and last month that have a REAL value, or null when there is none.
  firstMonth: string | null;
  latestMonth: string | null;
}

export interface NormalisedPoint {
  elevationM: number;
  providerVersion: string;
  sources: string[];
  series: NormalisedSeries[];
}

const KEY = /^(\d{4})(\d{2})$/;

// Turns NASA's response into clean monthly rows. The rules come from the W3D1 spike:
//  - keys are YYYYMM, and YYYY13 is the ANNUAL value, not a month: skipped (we compute annual values ourselves);
//  - the fill value (-999) means "no data" and becomes null, while a real 0 stays 0;
//  - months before the first real value (solar before 1984) and after the last real value
//    (not published yet) are dropped; only gaps inside the real range stay as null rows;
//  - each variable must arrive in the unit we expect, or the run stops instead of storing wrong numbers.
export function normaliseMonthly(
  response: PowerMonthlyResponse,
  variables: readonly NasaPowerVariable[] = NASA_POWER_VARIABLES
): NormalisedPoint {
  const fill = response.header.fill_value;

  const series = variables.map(definition => {
    const values = response.properties.parameter[definition.parameter];
    const meta = response.parameters[definition.parameter];
    if (!values || !meta) {
      throw new NasaPowerError(
        'invalid_response',
        `NASA's response has no data for ${definition.parameter}`
      );
    }
    if (meta.units !== definition.unit) {
      throw new NasaPowerError(
        'unit_mismatch',
        `${definition.parameter} arrived in "${meta.units}" but "${definition.unit}" was expected`
      );
    }

    const months: MonthlyObservation[] = [];
    for (const [key, raw] of Object.entries(values)) {
      const match = KEY.exec(key);
      if (!match) {
        throw new NasaPowerError(
          'invalid_response',
          `Unexpected period key "${key}" for ${definition.parameter}`
        );
      }
      const month = Number(match[2]);
      if (month === 13) {
        continue;
      }
      if (month < 1 || month > 12) {
        throw new NasaPowerError(
          'invalid_response',
          `Unexpected period key "${key}" for ${definition.parameter}`
        );
      }
      months.push({
        periodStart: `${match[1]}-${match[2]}-01`,
        value: raw === fill ? null : raw,
      });
    }
    months.sort((a, b) => a.periodStart.localeCompare(b.periodStart));

    const first = months.findIndex(month => month.value !== null);
    let last = months.length - 1;
    while (last >= 0 && months[last].value === null) {
      last -= 1;
    }
    const observations = first === -1 ? [] : months.slice(first, last + 1);

    return {
      variable: definition.variable,
      parameter: definition.parameter,
      unit: definition.unit,
      observations,
      firstMonth: first === -1 ? null : months[first].periodStart,
      latestMonth: first === -1 ? null : months[last].periodStart,
    };
  });

  return {
    elevationM: response.geometry.coordinates[2],
    providerVersion: response.header.api.version,
    sources: response.header.sources,
    series,
  };
}
