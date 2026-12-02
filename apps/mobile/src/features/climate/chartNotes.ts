import { formatYearMonth } from './format';
import { dataTypeLabel } from './present';
import type {
  ClimateVariable,
  Granularity,
  Provenance,
  SeriesPoint,
} from './types';

// What the chart's numbers are and their unit, e.g. "Yearly average (°C)", "Monthly total (mm)".
export function chartHeading(
  variable: ClimateVariable,
  granularity: Granularity,
  unit: string
): string {
  const kind = variable === 'precipitation' ? 'total' : 'average';
  return `${granularity === 'year' ? 'Yearly' : 'Monthly'} ${kind} (${unit})`;
}

// Why part of the line is missing, or null when nothing is. A gap is a point without a value.
export function gapNote(
  points: SeriesPoint[],
  granularity: Granularity
): string | null {
  const gaps = points.filter(point => point.value === null);
  if (gaps.length === 0) {
    return null;
  }

  if (granularity === 'month') {
    return gaps.length === 1
      ? `${formatYearMonth(gaps[0].period)} has no data and is left blank.`
      : `${gaps.length} months have no data and are left blank.`;
  }

  if (gaps.length > 1) {
    return `${gaps.length} years do not have all 12 months of data and are left out of the line.`;
  }
  const [gap] = gaps;
  return gap.status === 'partial'
    ? `${gap.period} has ${gap.monthsWithData} of 12 months, so it is left out of the line.`
    : `${gap.period} has no data and is left out of the line.`;
}

// Who supplied the chart's numbers. A yearly chart also says which months were really used; a
// monthly chart already names its window, so that part is left out.
export function sourceLine(
  provenance: Provenance | null,
  granularity: Granularity
): string | null {
  if (!provenance) {
    return null;
  }
  const source = `Source: ${provenance.sourceName} · ${dataTypeLabel(
    provenance.dataType
  )}`;
  if (
    granularity === 'month' ||
    !provenance.periodStart ||
    !provenance.periodEnd
  ) {
    return source;
  }
  return `${source} · data ${formatYearMonth(
    provenance.periodStart
  )} – ${formatYearMonth(provenance.periodEnd)}`;
}
