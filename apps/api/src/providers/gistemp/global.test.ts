import { readFileSync } from 'node:fs';
import path from 'node:path';

import { GistempError } from './errors';
import { parseGlobalCsv } from './global';

// The real file, downloaded 2026-12-04.
const real = readFileSync(
  path.join(__dirname, 'fixtures/GLB.Ts+dSST-2026-12-04.csv'),
  'utf8'
);

const csv = (...rows: string[]) =>
  [
    'Land-Ocean: Global Means',
    'Year,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON',
    ...rows,
  ].join('\n');

describe('parseGlobalCsv', () => {
  it('reads every complete year of the real file', () => {
    const years = parseGlobalCsv(real);

    expect(years[0]).toEqual({ year: 1880, value: -0.18 });
    expect(years.find(y => y.year === 2024)).toEqual({
      year: 2024,
      value: 1.28,
    });
    expect(years[years.length - 1]).toEqual({ year: 2025, value: 1.19 });
    // 1880-2025: 2026 has no J-D yet ("***"), so it is left out.
    expect(years).toHaveLength(146);
  });

  it('accepts Windows line endings', () => {
    expect(
      parseGlobalCsv(
        csv('1880,0,0,0,0,0,0,0,0,0,0,0,0,-.18').replace(/\n/g, '\r\n')
      )
    ).toEqual([{ year: 1880, value: -0.18 }]);
  });

  it('skips years without a J-D value', () => {
    expect(
      parseGlobalCsv(
        csv(
          '2025,1,1,1,1,1,1,1,1,1,1,1,1,1.19',
          '2026,1,1,1,1,1,1,1,1,1,1,***,***,***'
        )
      )
    ).toEqual([{ year: 2025, value: 1.19 }]);
  });

  it.each([
    ['another title', 'Land Only: Global Means\nYear,Jan\n1880,1'],
    ['other columns', 'Land-Ocean: Global Means\nYear,J-D,Jan\n1880,1,1'],
    ['a broken number', csv('1880,0,0,0,0,0,0,0,0,0,0,0,0,abc')],
    ['a broken year', csv('18x0,0,0,0,0,0,0,0,0,0,0,0,0,1')],
    [
      'years out of order',
      csv('1881,0,0,0,0,0,0,0,0,0,0,0,0,1', '1880,0,0,0,0,0,0,0,0,0,0,0,0,1'),
    ],
    ['no complete year', csv('2026,1,1,1,1,1,1,1,1,1,1,***,***,***')],
    ['an HTML error page', '<html><body>Service unavailable</body></html>'],
  ])('rejects %s', (_name, text) => {
    expect(() => parseGlobalCsv(text)).toThrow(GistempError);
  });
});
