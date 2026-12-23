import type { ModelAnswer } from './assistant.schemas';
import type { AssistantAnswer, Citation } from './assistant.types';
import type { SourceRegistry } from './sources';

export const UNVERIFIED_NUMBER_NOTE =
  'Some numbers in this answer could not be checked against the loaded data.';

// A number that is not part of a word, so the 2 in "CO2" or "D2" is skipped.
const NUMBER = /(?<![A-Za-z\d.])\d+(?:,\d{3})*(?:\.\d+)?/g;

function numbersIn(text: string): number[] {
  // "489 000" is how the WHO writes thousands.
  const joined = text.replace(/(\d) (?=\d{3}\b)/g, '$1');
  return (joined.match(NUMBER) ?? []).map(match =>
    Number(match.replace(/,/g, ''))
  );
}

// The model is asked to cite honestly; this is the check that it did.
export function checkAnswer(
  model: ModelAnswer,
  sources: SourceRegistry,
  question: string
): AssistantAnswer {
  const answer = model.answer
    .replace(/\s*\[[DI]\d+(?:\s*,\s*[DI]\d+)*\]/g, '')
    .trim();

  // IDs that were never given out in this request are dropped.
  const citations = [...new Set(model.citationIds)]
    .map(id => sources.get(id))
    .filter((citation): citation is Citation => citation !== undefined);

  const known = new Set([question, ...sources.texts()].flatMap(numbersIn));
  const unverified = numbersIn(answer).some(value => !known.has(value));

  return {
    answer,
    citations,
    limitations: unverified
      ? [...model.limitations, UNVERIFIED_NUMBER_NOTE]
      : model.limitations,
    sufficientEvidence: model.sufficientEvidence && !unverified,
    followUps: model.followUps.slice(0, 3),
  };
}
