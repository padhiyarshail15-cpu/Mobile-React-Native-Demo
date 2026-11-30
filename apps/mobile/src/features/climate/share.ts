import { Share } from 'react-native';

import { dataTypeLabel } from './present';
import type { ClimateIndicators } from './types';

// The text sent to the share sheet. It reuses the server's insight sentence, so the numbers match the
// screen exactly, and adds what kind of data it is. null = there is nothing honest to share yet.
export function buildShareMessage(data: ClimateIndicators): string | null {
  const provenance = data.variables.temperature.provenance;
  if (!data.insight || !provenance) {
    return null;
  }
  return [
    data.insight,
    `Data: ${provenance.sourceName} (${dataTypeLabel(provenance.dataType)}), ${
      provenance.spatialResolution
    }.`,
    'Shared from ClimateLens.',
  ].join('\n');
}

export async function shareClimate(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch {
    // The share sheet failed to open. There is nothing the user can fix, so stay on the screen.
  }
}
