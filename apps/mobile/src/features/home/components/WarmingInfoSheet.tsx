import { Text } from '@repo/ui';
import {
  InfoSection,
  InfoSheet,
  InfoSource,
} from '~/components/InfoSheet/InfoSheet';
import { formatDate } from '~/features/climate/format';
import type { ClimateWarming } from '~/features/warming/types';

type WarmingInfoSheetProps = {
  warming: ClimateWarming;
  onClose: () => void;
};

const GRID_NAMES = {
  '250km': 'land weather stations within 250 km',
  '1200km': 'land and ocean records within 1200 km',
};

// Where the local warming numbers come from and what they mean. Opened from the ⓘ on the warming
// card; it also carries the citation that NASA GISS asks for.
export function WarmingInfoSheet({ warming, onClose }: WarmingInfoSheetProps) {
  const { baseline, recent, grid, provenance } = warming;
  const change = provenance.change;
  const temperature = provenance.temperature;

  return (
    <InfoSheet title="About these numbers" onClose={onClose}>
      <InfoSection title="How they are made">
        {warming.method ? <Text>{warming.method}</Text> : null}
        {baseline && baseline.value !== null ? (
          <Text muted>
            The {baseline.label} temperature is an estimate: NASA POWER records
            start in 1981, so it is the recent temperature minus the change that
            NASA GISTEMP measured.
          </Text>
        ) : null}
        {baseline && recent && grid ? (
          <Text muted>
            {baseline.years} complete years in {baseline.label} and{' '}
            {recent.years} in {recent.label}, from {GRID_NAMES[grid]}.
          </Text>
        ) : null}
      </InfoSection>

      <InfoSection title="Local, not global">
        <Text muted>
          This is the change in your area. The Paris Agreement’s 1.5 °C and 2 °C
          limits are about the whole planet’s average, compared with 1850–1900,
          so a local number cannot be checked against them directly; the World
          card shows that comparison. Land also warms faster than the oceans.
        </Text>
      </InfoSection>

      <InfoSection title="Sources">
        {change ? (
          <InfoSource
            heading={`Change: ${change.shortCredit}`}
            details={`${change.dataset}. ${
              change.spatialResolution
            }. Accessed ${formatDate(change.retrievedAt)}.`}
            attribution={change.attribution}
            url={change.sourceUrl}
          />
        ) : null}
        {temperature ? (
          <InfoSource
            heading={`Temperature: ${temperature.sourceName}`}
            details={`${temperature.variable}. ${
              temperature.spatialResolution
            }. Accessed ${formatDate(temperature.retrievedAt)}.`}
            attribution={temperature.attribution}
            url={temperature.sourceUrl}
          />
        ) : null}
      </InfoSection>
    </InfoSheet>
  );
}
