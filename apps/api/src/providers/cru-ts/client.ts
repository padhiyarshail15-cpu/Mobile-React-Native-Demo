import { gunzipSync } from 'node:zlib';

import type { Logger } from '../../config/logger';

import { CruError } from './errors';

// The small part of fetch's Response that we use, so tests can pass plain objects.
export interface DownloadResponse {
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}
export type DownloadFetch = (
  url: string,
  init: { signal: AbortSignal }
) => Promise<DownloadResponse>;

export interface CruClientOptions {
  fetchImpl?: DownloadFetch;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
  retryBaseMs?: number;
  // The decadal files are 25-60 MB, so the timeout is generous.
  timeoutMs?: number;
  logger?: Pick<Logger, 'warn'>;
}

export interface CruClient {
  // A gzipped file, returned gunzipped.
  download(url: string): Promise<Uint8Array>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

export function createCruClient(options: CruClientOptions = {}): CruClient {
  const {
    fetchImpl = fetch as unknown as DownloadFetch,
    sleep = defaultSleep,
    // The CRU server drops long downloads often, and one lost file would restart the whole run.
    maxRetries = 8,
    retryBaseMs = 2000,
    timeoutMs = 300_000,
    logger,
  } = options;

  async function download(url: string): Promise<Uint8Array> {
    const name = url.slice(url.lastIndexOf('/') + 1);
    let attempt = 0;

    for (;;) {
      let failure: CruError;
      try {
        const response = await fetchImpl(url, {
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.status === 200) {
          const bytes = new Uint8Array(await response.arrayBuffer());
          try {
            return gunzipSync(bytes);
          } catch {
            failure = new CruError(
              'invalid_file',
              `${name} is not a gzip file`
            );
          }
        } else if (response.status === 429 || response.status >= 500) {
          failure = new CruError(
            'server',
            `CRU answered ${response.status} for ${name}`,
            response.status
          );
        } else {
          throw new CruError(
            'unexpected_status',
            `CRU answered ${response.status} for ${name}`,
            response.status
          );
        }
      } catch (cause) {
        if (cause instanceof CruError) {
          throw cause;
        }
        const timedOut =
          (cause as { name?: string } | null)?.name === 'TimeoutError';
        failure = new CruError(
          timedOut ? 'timeout' : 'network',
          `Could not download ${name} from CRU`
        );
      }

      if (attempt >= maxRetries) {
        throw failure;
      }
      logger?.warn(
        { file: name, attempt: attempt + 1, kind: failure.kind },
        'CRU download failed, retrying'
      );
      await sleep(Math.min(retryBaseMs * 2 ** attempt, 30_000));
      attempt += 1;
    }
  }

  return { download };
}
