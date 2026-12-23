export interface Citation {
  // "D1" for data a tool returned in this request, "I3" for a curated impact note.
  id: string;
  kind: 'data' | 'impact';
  title: string;
  sourceName: string;
  sourceUrl: string;
}

// POST /assistant/ask.
export interface AssistantAnswer {
  answer: string;
  citations: Citation[];
  limitations: string[];
  sufficientEvidence: boolean;
  followUps: string[];
}
