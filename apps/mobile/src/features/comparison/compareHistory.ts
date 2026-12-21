import { formatAnomaly } from '~/features/climate/format';
import {
  baselineLabel,
  historyUnavailableMessage,
} from '~/features/climate/historyPresent';
import { yearsLabel } from '~/features/climate/metricDetails';
import { VARIABLE_META } from '~/features/climate/present';
import type {
  ClimateLocation,
  HistoryPoint,
  HistorySummary,
  HistoryVariable,
  HistoryVariableResult,
} from '~/features/climate/types';

import { PLACE_COLORS } from './present';

// One place's side of the comparison.
export interface ComparedPlace {
  location: ClimateLocation;
  result: HistoryVariableResult;
}

// A place that has numbers to compare.
export interface ReadyPlace extends ComparedPlace {
  summary: HistorySummary;
}

// Null when the place has nothing to compare.
export function withSummary({
  location,
  result,
}: ComparedPlace): ReadyPlace | null {
  return result.available && result.summary
    ? { location, result, summary: result.summary }
    : null;
}

// Why a place has nothing to compare, naming the place.
export function missingMessage({ location, result }: ComparedPlace): string {
  return `${location.name}: ${
    result.available
      ? 'No complete years in this range yet.'
      : historyUnavailableMessage(result)
  }`;
}

// A piece of the takeaway. Pieces with a colour are the values to highlight.
export interface TakeawayPart {
  text: string;
  color?: string;
}

const NOUNS: Record<HistoryVariable, string> = {
  temperature: 'temperature',
  precipitation: 'rain',
  humidity: 'humidity',
  wind: 'wind speed',
  solar: 'sunlight',
};

// Which place changed more, worked out from the rounded numbers on screen so the words always
// agree with them. It says what the data shows, never why.
export function takeawayParts(
  first: ReadyPlace,
  second: ReadyPlace
): TakeawayPart[] {
  const { variable, unit } = first.result;
  const digits = VARIABLE_META[variable].anomalyDecimals;
  const noun = NOUNS[variable];
  const side = (place: ReadyPlace, color: string) => {
    const text = formatAnomaly(place.summary.meanAnomaly, digits, unit);
    const rounded = Number(Math.abs(place.summary.meanAnomaly).toFixed(digits));
    const sign = text.startsWith('+') ? 1 : text.startsWith('−') ? -1 : 0;
    return {
      name: place.location.name,
      part: { text, color },
      sign,
      amount: sign * rounded,
    };
  };
  const a = side(first, PLACE_COLORS.first);
  const b = side(second, PLACE_COLORS.second);
  const start = `In ${yearsLabel(first.result)}, `;
  const end = {
    text: `, each compared with its own ${baselineLabel(
      first.result
    )} average.`,
  };

  if (a.part.text === b.part.text) {
    return [
      { text: `${start}${noun} changed by about the same in both places: ` },
      a.part,
      end,
    ];
  }
  const [higher, lower] = a.amount > b.amount ? [a, b] : [b, a];
  if (higher.sign > 0 && lower.sign < 0) {
    return [
      { text: `${start}${noun} went up in ${higher.name} (` },
      higher.part,
      { text: `) and down in ${lower.name} (` },
      lower.part,
      { text: ')' },
      end,
    ];
  }
  const [more, less] = higher.sign > 0 ? [higher, lower] : [lower, higher];
  const direction = higher.sign > 0 ? 'increase' : 'decrease';
  return [
    {
      text: `${start}${more.name} had a bigger ${direction} in ${noun} than ${less.name}: `,
    },
    more.part,
    { text: ' against ' },
    less.part,
    end,
  ];
}

// Things that do not stop the comparison but change how to read it.
export function readingNotes(first: ReadyPlace, second: ReadyPlace): string[] {
  const notes: string[] = [];
  const a = first.location;
  const b = second.location;

  for (const { name, level } of [a, b]) {
    if (level !== 'city') {
      notes.push(
        `${name} is shown by one representative point, not an average over the whole ${level}.`
      );
    }
  }
  if (a.level !== b.level) {
    notes.push(
      `${a.name} is a ${a.level} and ${b.name} is a ${b.level}, so they are not the same kind of area.`
    );
  }
  const gridA = first.result.provenance?.spatialResolution;
  const gridB = second.result.provenance?.spatialResolution;
  if (gridA && gridB && gridA !== gridB) {
    notes.push(
      `The data is not equally local: ${gridA} for ${a.name}, and ${gridB} for ${b.name}.`
    );
  }
  if (first.summary.years !== second.summary.years) {
    notes.push(
      `The averages cover different years: ${first.summary.years} complete years for ${a.name} and ${second.summary.years} for ${b.name}.`
    );
  }
  if (sameSeries(first.result.points, second.result.points)) {
    notes.push(
      'Both places have the same change in every year. They probably share a grid cell, so this data cannot tell them apart.'
    );
  }
  return notes;
}

// Two points in one grid cell get the same stored numbers.
function sameSeries(a: HistoryPoint[], b: HistoryPoint[]): boolean {
  const real = a.filter(point => point.anomaly !== null);
  return (
    real.length >= 2 &&
    a.length === b.length &&
    a.every((point, index) => point.anomaly === b[index].anomaly)
  );
}
