import {
  VARIABLE_META,
  formatCurrentAnomaly,
  formatCurrentValue,
} from '../present';
import type { VariableSummary } from '../types';

import { MetricTile } from './MetricTile';

type VariableTileProps = {
  variable: VariableSummary;
  baseline: string;
  withAnomaly?: boolean;
};

// One tile for one variable. The caption names the period, because solar can end months
// before the weather variables.
export function VariableTile({
  variable,
  baseline,
  withAnomaly = false,
}: VariableTileProps) {
  const meta = VARIABLE_META[variable.variable];
  const current = variable.available ? variable.current : undefined;
  return (
    <MetricTile
      label={meta.label}
      value={formatCurrentValue(variable)}
      color={meta.color}
      caption={current?.label}
      detail={
        withAnomaly && current
          ? `${formatCurrentAnomaly(variable)} vs ${baseline}`
          : undefined
      }
    />
  );
}
