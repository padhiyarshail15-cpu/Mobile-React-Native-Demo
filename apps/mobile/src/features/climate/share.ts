import { Share } from 'react-native';

import { HISTORY_VARIABLES } from './historyPresent';
import { insightParts } from './insight';
import { VARIABLE_META, dataTypeLabel } from './present';
import type { ClimateHistory } from './types';

// The text sent to the share sheet: the same sentences as the Climate Insight card, then where each
// figure comes from. null = there is nothing honest to share yet.
export function buildShareMessage(history: ClimateHistory): string | null {
  const insight = insightParts(history)
    .map(part => part.text)
    .join('');
  if (!insight) {
    return null;
  }
  const sources = HISTORY_VARIABLES.map(name => history.variables[name])
    .flatMap(({ variable, available, summary, provenance }) =>
      available && summary && provenance
        ? [
            `${VARIABLE_META[variable].label}: ${
              provenance.sourceName
            } (${dataTypeLabel(provenance.dataType)})`,
          ]
        : []
    )
    .join(', ');
  return [insight, `Data: ${sources}.`, 'Shared from ClimateLens.'].join('\n');
}

export async function shareClimate(message: string): Promise<void> {
  try {
    await Share.share({ message });
  } catch {
    // The share sheet failed to open. There is nothing the user can fix, so stay on the screen.
  }
}
