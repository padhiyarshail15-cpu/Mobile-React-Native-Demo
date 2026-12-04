export type GistempErrorKind =
  | 'network' // no response at all
  | 'timeout' // no answer in time
  | 'server' // HTTP 5xx or 429 that survived every retry
  | 'unexpected_status' // any other HTTP status
  | 'invalid_file'; // downloaded, but not the NetCDF layout we rely on

export class GistempError extends Error {
  constructor(
    readonly kind: GistempErrorKind,
    message: string,
    readonly status?: number
  ) {
    super(message);
    this.name = 'GistempError';
  }
}
