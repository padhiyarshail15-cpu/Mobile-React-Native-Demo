import {
  ANOMALY_BINS,
  anomalyBin,
  drawOrder,
  isAreaPoint,
  markerLabel,
  markerYears,
  regionCoordinates,
} from '../src/features/map/mapScale';
import type { MapMarker } from '../src/features/map/types';

const marker = (overrides: Partial<MapMarker>): MapMarker => ({
  id: 1,
  name: 'Ahmedabad',
  level: 'city',
  lat: 23.02,
  lon: 72.57,
  year: 2025,
  value: 26.7,
  anomaly: -0.9,
  representativeNote: null,
  ...overrides,
});

describe('anomalyBin', () => {
  it('has seven steps, from cooler to warmer', () => {
    expect(ANOMALY_BINS.map(bin => bin.centre)).toEqual([
      -1.5, -1, -0.5, 0, 0.5, 1, 1.5,
    ]);
  });

  it.each([
    [-0.92, -1], // Ahmedabad
    [1.17, 1], // São Paulo
    [0, 0],
    [0.1, 0],
    [-0.1, 0],
    [0.4, 0.5],
    [-0.4, -0.5],
    [0.8, 1],
  ])('puts a difference of %f in the step centred on %f', (anomaly, centre) => {
    expect(anomalyBin(anomaly).centre).toBe(centre);
  });

  it('puts the lower edge of a step in that step', () => {
    expect(anomalyBin(0.25).centre).toBe(0.5);
    expect(anomalyBin(-0.25).centre).toBe(0);
    expect(anomalyBin(0.75).centre).toBe(1);
    expect(anomalyBin(-0.75).centre).toBe(-0.5);
  });

  it('keeps the end colours for anything beyond the scale', () => {
    expect(anomalyBin(3).centre).toBe(1.5);
    expect(anomalyBin(-9).centre).toBe(-1.5);
  });

  it('uses blue for cooler, a near-white middle, and warm colours for warmer', () => {
    expect(anomalyBin(-1).color).toBe('#4393C3');
    expect(anomalyBin(0).color).toBe('#F7F7F7');
    expect(anomalyBin(1).color).toBe('#D6604D');
  });

  it('gives every step a legend label and a text colour that stays readable', () => {
    ANOMALY_BINS.forEach(bin => {
      expect(bin.label).toBeTruthy();
      expect(['#FFFFFF', '#111827']).toContain(bin.textColor);
    });
    // Dark fills get white text, light fills get dark text.
    expect(anomalyBin(-1.5).textColor).toBe('#FFFFFF');
    expect(anomalyBin(0).textColor).toBe('#111827');
    expect(anomalyBin(1.5).textColor).toBe('#FFFFFF');
  });
});

describe('markerLabel', () => {
  it('writes a signed difference with one decimal', () => {
    expect(markerLabel(0.78)).toBe('+0.8');
    expect(markerLabel(-0.92)).toBe('−0.9');
    expect(markerLabel(0)).toBe('0.0');
  });

  it('never writes a minus in front of zero', () => {
    expect(markerLabel(-0.04)).toBe('0.0');
  });
});

describe('isAreaPoint and drawOrder', () => {
  it('treats everything except a city as one point for a larger area', () => {
    expect(isAreaPoint({ level: 'city' })).toBe(false);
    expect(isAreaPoint({ level: 'state' })).toBe(true);
    expect(isAreaPoint({ level: 'district' })).toBe(true);
    expect(isAreaPoint({ level: 'country' })).toBe(true);
  });

  it('draws areas first and cities last, keeping the order within each group', () => {
    const markers = [
      marker({ id: 1, name: 'Ahmedabad', level: 'city' }),
      marker({ id: 19, name: 'Gujarat', level: 'state' }),
      marker({ id: 2, name: 'Mumbai', level: 'city' }),
      marker({ id: 39, name: 'India', level: 'country' }),
    ];

    expect(drawOrder(markers).map(m => m.name)).toEqual([
      'Gujarat',
      'India',
      'Ahmedabad',
      'Mumbai',
    ]);
  });

  it('does not change the list it is given', () => {
    const markers = [
      marker({ id: 1, level: 'city' }),
      marker({ id: 19, level: 'state' }),
    ];

    drawOrder(markers);

    expect(markers.map(m => m.id)).toEqual([1, 19]);
  });
});

describe('markerYears', () => {
  it('names the one year when every place has the same latest year', () => {
    expect(markerYears([marker({ year: 2025 }), marker({ year: 2025 })])).toBe(
      '2025'
    );
  });

  it('gives a range when places differ', () => {
    expect(markerYears([marker({ year: 2024 }), marker({ year: 2025 })])).toBe(
      '2024–2025'
    );
  });

  it('is empty without markers', () => {
    expect(markerYears([])).toBe('');
  });
});

describe('regionCoordinates', () => {
  const markers = [
    marker({ id: 1, lat: 23.02, lon: 72.57 }),
    marker({ id: 29, name: 'London', lat: 51.51, lon: -0.13 }),
  ];

  it('fits every marker for the world view', () => {
    expect(regionCoordinates('world', markers)).toEqual([
      { latitude: 23.02, longitude: 72.57 },
      { latitude: 51.51, longitude: -0.13 },
    ]);
  });

  it('fits a box around India for the India view, whatever the markers are', () => {
    expect(regionCoordinates('india', markers)).toEqual([
      { latitude: 6, longitude: 67 },
      { latitude: 36, longitude: 98 },
    ]);
    expect(regionCoordinates('india', [])).toHaveLength(2);
  });

  it('has nothing to fit when there are no markers in the world view', () => {
    expect(regionCoordinates('world', [])).toEqual([]);
  });
});
