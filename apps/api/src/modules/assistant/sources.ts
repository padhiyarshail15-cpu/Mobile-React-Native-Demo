import type { Citation } from './assistant.types';

// Everything the model was shown during ONE request. An answer may only cite an ID
// from here, and may only use numbers that appear here.
export interface SourceRegistry {
  // Gives a tool result a data ID ("D1", "D2", …) and returns the text for the model.
  addData(source: Omit<Citation, 'id' | 'kind'>, result: object): string;
  // Impact notes already have fixed IDs.
  addNote(citation: Citation, text: string): void;
  get(id: string): Citation | undefined;
  texts(): string[];
}

export function createSourceRegistry(): SourceRegistry {
  const citations = new Map<string, Citation>();
  const seen: string[] = [];
  let dataCount = 0;

  return {
    addData(source, result) {
      dataCount += 1;
      const id = `D${dataCount}`;
      citations.set(id, { id, kind: 'data', ...source });
      const text = JSON.stringify({ sourceId: id, ...result });
      seen.push(JSON.stringify(result));
      return text;
    },
    addNote(citation, text) {
      citations.set(citation.id, citation);
      seen.push(text);
    },
    get: id => citations.get(id),
    texts: () => seen,
  };
}
