import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { fillPath } from './anomaly-line-chart.utils';
import type { LineAxis, LineSeries } from './anomaly-line-chart.utils';

// The fill fades from the line down to almost nothing. Two fills overlap, so each is lighter.
const TOP_OPACITY = 0.45;
const TOP_OPACITY_PAIR = 0.3;
const BOTTOM_OPACITY = 0.03;

type LineFillProps = {
  series: LineSeries[];
  axis: LineAxis;
  yearWidth: number;
  height: number;
};

// The soft background under each line. The chart library leaves out the whole fill of a line with a
// missing year, so it is drawn here, with a gap at those years.
export function LineFill({ series, axis, yearWidth, height }: LineFillProps) {
  const width = yearWidth * ((series[0]?.points.length ?? 1) - 1);
  const topOpacity = series.length > 1 ? TOP_OPACITY_PAIR : TOP_OPACITY;

  return (
    <Svg width={width} height={height}>
      <Defs>
        {series.map(({ name, color }, index) => (
          <LinearGradient
            key={name}
            id={`line-fill-${index}`}
            x1="0"
            y1="0"
            x2="0"
            y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={topOpacity} />
            <Stop offset="1" stopColor={color} stopOpacity={BOTTOM_OPACITY} />
          </LinearGradient>
        ))}
      </Defs>
      {series.map(({ name, points }, index) => (
        <Path
          key={name}
          d={fillPath(points, axis, yearWidth, height)}
          fill={`url(#line-fill-${index})`}
        />
      ))}
    </Svg>
  );
}
