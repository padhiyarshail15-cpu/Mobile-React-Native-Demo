import type { AmountRow } from '~/features/climate/metricDetails';

import { presentWarming } from './present';
import type { ClimateWarming } from './types';

// GISTEMP gives only the change, so the temperatures themselves are the Home card's rounded figures,
// labelled with their own years.
export function temperatureRows(
  warming: ClimateWarming | undefined
): AmountRow[] {
  const display = warming ? presentWarming(warming) : null;
  if (!display || !display.baselineValue || !display.recentValue) {
    return [];
  }
  return [
    {
      label: `${display.baselineLabel} average`,
      value: `${display.baselineValue} °C`,
    },
    {
      label: `${display.recentLabel} average`,
      value: `${display.recentValue} °C`,
    },
  ];
}
