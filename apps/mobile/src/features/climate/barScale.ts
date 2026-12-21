// The rules both bar charts share (AnomalyBarChart and CompareBarChart), so they look and move alike.

export const PLOT_HEIGHT = 180;
export const ENTRANCE_MS = 1000;
// Bars grow one after another within this part of the entrance; the values fade in after them.
export const BAR_STAGGER = 0.45;
export const BAR_LENGTH = 0.35;
// Room above a positive bar (and below a negative one) for one line of values.
export const VALUE_ROOM = 16;
// Up to this many bars per place, every bar gets its value. Longer ranges label only the highest
// and lowest.
export const ALL_VALUES_UP_TO = 15;
// Above this many years bars are too thin to read, so both screens draw a scrolling line instead.
export const MAX_BAR_YEARS = 20;
// The years are tilted so that more of them fit side by side under the chart.
export const YEAR_ROW_HEIGHT = 36;
export const YEAR_LABEL_HEIGHT = 16;
// The narrowest bar slot in which tilted years do not overlap.
const YEAR_LABEL_SPACING = 20;

export interface BarScale {
  // Where the zero line sits, from the top of the plot.
  zeroY: number;
  // Points of height per unit of change.
  scale: number;
}

// The zero line sits where the data needs it, so there is no empty half below all-positive bars
// and the years stay right under the chart.
export function barScale(
  anomalies: number[],
  valueRows: { up: number; down: number } = { up: 1, down: 1 }
): BarScale {
  const largestUp = Math.max(0, ...anomalies);
  const largestDown = Math.max(0, ...anomalies.map(value => -value));
  const span = largestUp + largestDown;
  const roomUp = largestUp > 0 ? VALUE_ROOM * valueRows.up : 0;
  const roomDown = largestDown > 0 ? VALUE_ROOM * valueRows.down + 2 : 0;
  if (span === 0) {
    return { zeroY: PLOT_HEIGHT, scale: 0 };
  }
  const scale = (PLOT_HEIGHT - roomUp - roomDown) / span;
  return { zeroY: roomUp + largestUp * scale, scale };
}

// A bar is never thinner than a line, so a year close to the average still shows.
export function barHeight(anomaly: number, { scale }: BarScale): number {
  return Math.max(Math.abs(anomaly) * scale, 1);
}

// Label every year, or every second or third one when the slots are narrow.
export function yearStep(slot: number): number {
  return slot > 0 ? Math.max(1, Math.ceil(YEAR_LABEL_SPACING / slot)) : 1;
}

// "+1.2" or "−0.3". The unit is left out so the labels stay narrow enough to sit side by side.
export function signedValue(value: number, digits: number): string {
  const rounded = Number(value.toFixed(digits));
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${sign}${Math.abs(rounded).toFixed(digits)}`;
}
