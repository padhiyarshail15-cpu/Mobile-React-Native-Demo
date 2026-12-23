import { InfoSheet, InfoSource } from '~/components/InfoSheet/InfoSheet';
import type { Citation } from '~/features/assistant/types';

type CitationSheetProps = {
  citation: Citation;
  onClose: () => void;
};

export function CitationSheet({ citation, onClose }: CitationSheetProps) {
  return (
    <InfoSheet title="Source" onClose={onClose}>
      <InfoSource
        heading={citation.title}
        details={
          citation.kind === 'data'
            ? 'Climate data used for this answer.'
            : 'A published explanation of what warming means for people.'
        }
        attribution={citation.sourceName}
        url={citation.sourceUrl}
      />
    </InfoSheet>
  );
}
