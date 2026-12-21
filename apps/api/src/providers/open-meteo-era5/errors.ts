export type Era5ErrorKind =
  | 'network' // no response at all
  | 'timeout' // no answer in time
  | 'server' // HTTP 5xx or 429 that survived every retry
  | 'unexpected_status' // any other HTTP status
  | 'invalid_response'; // answered, but not the daily layout we rely on

export class Era5Error extends Error {
  constructor(
    readonly kind: Era5ErrorKind,
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'Era5Error';
  }
}
