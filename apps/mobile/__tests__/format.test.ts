import {
  formatAnomaly,
  formatDate,
  formatMetric,
  formatMonthNumber,
  formatYearMonth,
} from '../src/features/climate/format';

describe('formatMetric', () => {
  it('formats the value with its unit and digits', () => {
    expect(formatMetric(27.44, 1, '°C')).toBe('27.4 °C');
    expect(formatMetric(812, 0, 'mm')).toBe('812 mm');
  });

  it('rounds half up, where toFixed(1) would give 27.6', () => {
    expect(formatMetric(27.65, 1, '°C')).toBe('27.7 °C');
  });

  it('attaches percent without a space', () => {
    expect(formatMetric(62, 0, '%')).toBe('62%');
  });

  it('omits the space when there is no unit', () => {
    expect(formatMetric(5.6, 1, '')).toBe('5.6');
  });

  it('returns Unavailable instead of zero for missing values', () => {
    expect(formatMetric(null, 1, '°C')).toBe('Unavailable');
  });

  it('keeps a real zero as 0', () => {
    expect(formatMetric(0, 0, 'mm')).toBe('0 mm');
  });
});

describe('formatAnomaly', () => {
  it('signs positive anomalies', () => {
    expect(formatAnomaly(1.2)).toBe('+1.2 °C');
  });

  it('uses a real minus sign for negative anomalies', () => {
    expect(formatAnomaly(-0.92)).toBe('−0.9 °C');
  });

  it('shows no sign when the rounded value is zero', () => {
    expect(formatAnomaly(-0.04)).toBe('0.0 °C');
    expect(formatAnomaly(0.04)).toBe('0.0 °C');
  });

  it('takes digits and unit for other variables', () => {
    expect(formatAnomaly(-82.38, 0, 'mm')).toBe('−82 mm');
    expect(formatAnomaly(2.12, 0, '%')).toBe('+2%');
  });

  it('returns Unavailable for missing values', () => {
    expect(formatAnomaly(null)).toBe('Unavailable');
  });
});

describe('dates', () => {
  it('formats a year and month', () => {
    expect(formatYearMonth('2026-10')).toBe('Oct 2026');
    expect(formatYearMonth(null)).toBe('Unavailable');
  });

  it('names a month number', () => {
    expect(formatMonthNumber(4)).toBe('Apr');
  });

  it('formats the retrieval date from the text, not the device time zone', () => {
    expect(formatDate('2026-11-26T09:39:55.328Z')).toBe('26 Nov 2026');
    expect(formatDate('2026-01-05T23:59:59Z')).toBe('5 Jan 2026');
    expect(formatDate(null)).toBe('Unavailable');
  });
});
