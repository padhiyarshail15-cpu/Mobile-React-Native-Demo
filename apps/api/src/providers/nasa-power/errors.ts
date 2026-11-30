export type NasaPowerErrorKind =
  | 'network' // no response at all
  | 'timeout' // no answer in time
  | 'rate_limited' // HTTP 429 that survived every retry
  | 'server' // HTTP 5xx that survived every retry
  | 'validation' // HTTP 422: NASA rejected the request
  | 'unexpected_status' // any other HTTP status
  | 'invalid_response' // 200, but not the shape we rely on
  | 'unit_mismatch'; // a variable arrived in a different unit than we expect

export class NasaPowerError extends Error {
  constructor(
    readonly kind: NasaPowerErrorKind,
    message: string,
    readonly status?: number,
    // NASA's own explanations for a 422.
    readonly messages?: string[]
  ) {
    super(message);
    this.name = 'NasaPowerError';
  }
}

// These mean "something systematic changed". Retrying the next location would fail the same way,
// so an ingestion run stops instead of sending dozens more doomed requests.
export const SYSTEMIC_ERROR_KINDS: ReadonlySet<NasaPowerErrorKind> = new Set([
  'unit_mismatch',
  'invalid_response',
  'rate_limited',
]);
