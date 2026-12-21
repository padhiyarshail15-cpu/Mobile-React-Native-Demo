import {
  readingNotes,
  takeawayParts,
  withSummary,
} from '../src/features/comparison/compareHistory';
import type { ReadyPlace } from '../src/features/comparison/compareHistory';
import {
  ahmedabadHistory,
  withoutHistory,
} from '../src/test-utils/historyFixtures';

function place(name: string, meanAnomaly: number): ReadyPlace {
  const result = ahmedabadHistory.variables.temperature;
  const ready = withSummary({
    location: { ...ahmedabadHistory.location, name },
    result,
  });
  if (!ready) {
    throw new Error('The fixture has no summary');
  }
  return { ...ready, summary: { ...ready.summary, meanAnomaly } };
}

const takeaway = (a: number, b: number) =>
  takeawayParts(place('Ahmedabad', a), place('Mumbai', b))
    .map(part => part.text)
    .join('');

describe('takeawayParts', () => {
  it('names the place with the bigger increase', () => {
    expect(takeaway(0.66, 0.78)).toBe(
      'In 2022–2024, Mumbai had a bigger increase in temperature than Ahmedabad: +0.8 °C against +0.7 °C, each compared with its own 1951–1980 average.'
    );
  });

  it('names the place with the bigger decrease when neither went up', () => {
    expect(takeaway(-0.5, -0.2)).toContain(
      'Ahmedabad had a bigger decrease in temperature than Mumbai: −0.5 °C against −0.2 °C'
    );
  });

  it('says when one went up and the other down', () => {
    expect(takeaway(0.3, -0.2)).toContain(
      'temperature went up in Ahmedabad (+0.3 °C) and down in Mumbai (−0.2 °C)'
    );
  });

  it('calls equal rounded numbers about the same', () => {
    expect(takeaway(0.71, 0.74)).toContain(
      'changed by about the same in both places: +0.7 °C'
    );
  });
});

describe('readingNotes', () => {
  it('discloses places that share a grid cell', () => {
    expect(readingNotes(place('Mumbai', 1), place('Pune', 1))).toEqual([
      expect.stringContaining('They probably share a grid cell'),
    ]);
  });
});

describe('withSummary', () => {
  it('is null for a place with nothing to compare', () => {
    const { location, variables } = withoutHistory(ahmedabadHistory, 'wind');

    expect(withSummary({ location, result: variables.wind })).toBeNull();
  });
});
