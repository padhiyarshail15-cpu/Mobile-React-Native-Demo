import { GistempError } from './errors';

// Parses NASA's GLB.Ts+dSST.csv (the global Land-Ocean Temperature Index, relative to 1951-1980).
// Layout measured 2026-12-04 (docs/climatelens/GISTEMP_SPIKE.md):
//   Land-Ocean: Global Means
//   Year,Jan,Feb,...,Dec,J-D,D-N,DJF,MAM,JJA,SON
//   1880,-.19,-.25,...,-.18,***,...
// "***" means "no value yet" (the current year's J-D, for example).

export interface GlobalYear {
  year: number;
  // J-D: the January-December mean, in °C relative to 1951-1980.
  value: number;
}

const TITLE = 'Land-Ocean: Global Means';
const COLUMNS = [
  'Year',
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
  'J-D',
];
const ANNUAL = COLUMNS.indexOf('J-D');
const MISSING = '***';
const NUMBER = /^-?\d*\.?\d+$/;

const invalid = (message: string) =>
  new GistempError('invalid_file', `GLB.Ts+dSST.csv: ${message}`);

// Complete years only, oldest first. Anything unexpected stops the run instead of storing a wrong number.
export function parseGlobalCsv(text: string): GlobalYear[] {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines[0] !== TITLE) {
    throw invalid(`the first line is not "${TITLE}"`);
  }
  const header = (lines[1] ?? '').split(',');
  if (COLUMNS.some((column, index) => header[index] !== column)) {
    throw invalid(`the columns do not start with ${COLUMNS.join(',')}`);
  }

  const years: GlobalYear[] = [];
  for (const line of lines.slice(2)) {
    const cells = line.split(',');
    const year = Number(cells[0]);
    if (!/^\d{4}$/.test(cells[0] ?? '')) {
      throw invalid(`"${cells[0]}" is not a year`);
    }
    const previous = years[years.length - 1];
    if (previous && year <= previous.year) {
      throw invalid(`${year} is out of order`);
    }
    const annual = cells[ANNUAL];
    if (annual === MISSING) {
      continue;
    }
    if (annual === undefined || !NUMBER.test(annual)) {
      throw invalid(`the J-D value of ${year} is "${annual}"`);
    }
    years.push({ year, value: Number(annual) });
  }

  if (years.length === 0) {
    throw invalid('there are no complete years');
  }
  return years;
}
