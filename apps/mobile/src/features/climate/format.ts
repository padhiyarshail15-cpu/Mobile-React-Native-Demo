export const UNAVAILABLE_LABEL = 'Unavailable';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// Math.round, not toFixed: toFixed(1) turns 27.65 into "27.6" because of binary floats.
function roundTo(value: number, fractionDigits: number): number {
  const factor = 10 ** fractionDigits;
  const rounded = Math.round(value * factor) / factor;
  // Avoid "-0": a tiny negative value that rounds to zero must read as 0.
  return rounded === 0 ? 0 : rounded;
}

function withUnit(text: string, unit: string): string {
  return `${text}${unit === '' || unit === '%' ? '' : ' '}${unit}`;
}

export function formatMetric(
  value: number | null,
  fractionDigits: number,
  unit: string
): string {
  if (value === null) {
    return UNAVAILABLE_LABEL;
  }
  return withUnit(roundTo(value, fractionDigits).toFixed(fractionDigits), unit);
}

// The sign comes from the rounded value, so −0.04 reads "0.0", not "−0.0".
export function formatAnomaly(
  value: number | null,
  fractionDigits = 1,
  unit = '°C'
): string {
  if (value === null) {
    return UNAVAILABLE_LABEL;
  }
  const rounded = roundTo(value, fractionDigits);
  let sign = '';
  if (rounded > 0) {
    sign = '+';
  } else if (rounded < 0) {
    sign = '−';
  }
  return withUnit(`${sign}${Math.abs(rounded).toFixed(fractionDigits)}`, unit);
}

// "2026-10" → "Oct 2026".
export function formatYearMonth(value: string | null): string {
  if (value === null) {
    return UNAVAILABLE_LABEL;
  }
  const [year, month] = value.split('-');
  const name = MONTHS[Number(month) - 1];
  return name ? `${name} ${year}` : value;
}

// 4 → "Apr".
export function formatMonthNumber(month: number): string {
  return MONTHS[month - 1] ?? String(month);
}

// "2026-11-26T09:39:55.328Z" → "26 Nov 2026". Read from the text, so the device time zone cannot shift the day.
export function formatDate(iso: string | null): string {
  if (iso === null) {
    return UNAVAILABLE_LABEL;
  }
  const [year, month, day] = iso.slice(0, 10).split('-');
  const name = MONTHS[Number(month) - 1];
  return name ? `${Number(day)} ${name} ${year}` : iso;
}
