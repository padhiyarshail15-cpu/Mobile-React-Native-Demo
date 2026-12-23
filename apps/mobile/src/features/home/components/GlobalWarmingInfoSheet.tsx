import { Text } from '@repo/ui';
import {
  InfoLink,
  InfoSection,
  InfoSheet,
  InfoSource,
} from '~/components/InfoSheet/InfoSheet';
import { formatDate } from '~/features/climate/format';
import type { GlobalWarming } from '~/features/globalWarming/types';

type GlobalWarmingInfoSheetProps = {
  global: GlobalWarming;
  onClose: () => void;
};

// How the world-versus-pre-industrial numbers are made. Opened from the ⓘ on the World card.
export function GlobalWarmingInfoSheet({
  global,
  onClose,
}: GlobalWarmingInfoSheetProps) {
  const source = global.provenance;

  return (
    <InfoSheet title="About the world numbers" onClose={onClose}>
      <InfoSection title="How they are made">
        {global.method ? <Text>{global.method}</Text> : null}
        <Text muted>
          NASA’s record starts in 1880, so the comparison with {global.baseline}{' '}
          is an estimate. It is less certain than a comparison with a recent
          period.
        </Text>
        {source ? <InfoLink url={source.methodUrl} /> : null}
      </InfoSection>

      <InfoSection title="Single years and the Paris limits">
        <Text muted>
          The Paris Agreement aims to keep warming well below 2 °C and to try to
          limit it to 1.5 °C. Both refer to the long-term average (about 20
          years), so one year above 1.5 °C does not mean the limit has been
          passed. That is why the 10-year average is shown next to the latest
          year.
        </Text>
      </InfoSection>

      <InfoSection title="The world, not your place">
        <Text muted>
          These numbers are the average over the whole planet, land and ocean.
          The card above shows your area, which can warm faster or slower.
        </Text>
      </InfoSection>

      {source ? (
        <InfoSection title="Source">
          <InfoSource
            heading={source.shortCredit}
            details={`${source.dataset}, ${source.periodStart}–${
              source.periodEnd
            }. Accessed ${formatDate(source.retrievedAt)}.`}
            attribution={source.attribution}
            url={source.sourceUrl}
          />
        </InfoSection>
      ) : null}
    </InfoSheet>
  );
}
