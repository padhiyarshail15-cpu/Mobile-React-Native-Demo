import {
  DEFAULT_PERIOD,
  FIRST_YEAR,
  isMonthly,
  resolvePeriod,
} from '../src/features/climate/periodRange';
import type { PeriodSelection } from '../src/features/climate/periodRange';

const CURRENT_YEAR = 2026;

function select(overrides: Partial<PeriodSelection>): PeriodSelection {
  return { ...DEFAULT_PERIOD, ...overrides };
}

describe('resolvePeriod', () => {
  it('defaults to the last ten years, yearly', () => {
    expect(resolvePeriod(DEFAULT_PERIOD, CURRENT_YEAR)).toEqual({
      ok: true,
      range: { from: 2017, to: 2026, granularity: 'year' },
    });
  });

  it('gives 5Y and 10Y windows that end at the current year', () => {
    expect(resolvePeriod(select({ chip: '5Y' }), CURRENT_YEAR)).toEqual({
      ok: true,
      range: { from: 2022, to: 2026, granularity: 'year' },
    });
    expect(resolvePeriod(select({ chip: '10Y' }), CURRENT_YEAR)).toEqual({
      ok: true,
      range: { from: 2017, to: 2026, granularity: 'year' },
    });
  });

  it('starts All at the first NASA POWER year', () => {
    expect(resolvePeriod(select({ chip: 'All' }), CURRENT_YEAR)).toEqual({
      ok: true,
      range: { from: FIRST_YEAR, to: 2026, granularity: 'year' },
    });
  });

  it('makes 1Y the monthly view, fetching last year and this year', () => {
    expect(resolvePeriod(select({ chip: '1Y' }), CURRENT_YEAR)).toEqual({
      ok: true,
      range: { from: 2025, to: 2026, granularity: 'month' },
    });
  });

  it('treats only 1Y as monthly', () => {
    expect(isMonthly(select({ chip: '1Y' }))).toBe(true);
    expect(isMonthly(select({ chip: '5Y' }))).toBe(false);
    expect(isMonthly(DEFAULT_PERIOD)).toBe(false);
  });

  it('accepts a valid custom range', () => {
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: ' 1990 ', customTo: '2000' }),
        CURRENT_YEAR
      )
    ).toEqual({
      ok: true,
      range: { from: 1990, to: 2000, granularity: 'year' },
    });
  });

  it('asks for both custom years', () => {
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '1990' }),
        CURRENT_YEAR
      )
    ).toEqual({ ok: false, message: 'Enter a From and To year.' });
  });

  it('rejects years that are not four digits', () => {
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '90', customTo: '2000' }),
        CURRENT_YEAR
      )
    ).toEqual({ ok: false, message: 'Enter a From and To year.' });
  });

  it('keeps custom years inside 1981 and the current year', () => {
    const message = 'Years must be between 1981 and 2026.';
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '1980', customTo: '2000' }),
        CURRENT_YEAR
      )
    ).toEqual({ ok: false, message });
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '2000', customTo: '2027' }),
        CURRENT_YEAR
      )
    ).toEqual({ ok: false, message });
  });

  it('rejects a From year after the To year', () => {
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '2010', customTo: '2000' }),
        CURRENT_YEAR
      )
    ).toEqual({ ok: false, message: 'From must be on or before To.' });
  });

  it('allows a single-year custom range', () => {
    expect(
      resolvePeriod(
        select({ chip: 'Custom', customFrom: '2015', customTo: '2015' }),
        CURRENT_YEAR
      )
    ).toEqual({
      ok: true,
      range: { from: 2015, to: 2015, granularity: 'year' },
    });
  });
});
