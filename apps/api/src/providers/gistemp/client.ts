import { gunzipSync } from 'node:zlib';

import type { Logger } from '../../config/logger';

import { GISTEMP_BASE_URL } from './datasets';
import { GistempError } from './errors';

// The small part of fetch's Response that we use, so tests can pass plain objects.
export interface DownloadResponse {
  status: number;
  headers: { get(name: string): string | null };
  arrayBuffer(): Promise<ArrayBuffer>;
}
export type DownloadFetch = (
  url: string,
  init: { signal: AbortSignal; headers: Record<string, string> }
) => Promise<DownloadResponse>;

// GISS closes the connection on requests that carry Node's default User-Agent (measured 2026-12-03),
// so the client names itself, as polite crawlers do.
export const GISTEMP_USER_AGENT =
  'ClimateLens/0.1 (+https://github.com/padhiyarshail15-cpu/Mobile-React-Native-Demo)';

export interface GistempClientOptions {
  baseUrl?: string;
  fetchImpl?: DownloadFetch;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
  retryBaseMs?: number;
  // The gridded files are 10-30 MB, so the timeout is generous.
  timeoutMs?: number;
  logger?: Pick<Logger, 'warn'>;
}

export interface GistempFile {
  // The NetCDF bytes, already gunzipped.
  data: Uint8Array;
  // GISS's Last-Modified header, as YYYY-MM-DD. It changes when they publish a new month.
  lastModified: string | null;
}

export interface GistempText {
  text: string;
  lastModified: string | null;
}

export interface GistempClient {
  // A gzipped file under baseUrl, returned gunzipped.
  download(file: string): Promise<GistempFile>;
  // A plain-text file at a full URL (the global CSV lives outside baseUrl).
  fetchText(url: string): Promise<GistempText>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

function isoDay(header: string | null): string | null {
  if (!header) {
    return null;
  }
  const date = new Date(header);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function createGistempClient(
  options: GistempClientOptions = {}
): GistempClient {
  const {
    baseUrl = GISTEMP_BASE_URL,
    fetchImpl = fetch as unknown as DownloadFetch,
    sleep = defaultSleep,
    maxRetries = 3,
    retryBaseMs = 2000,
    timeoutMs = 180_000,
    logger,
  } = options;

  // Fetches the bytes at a URL, retrying temporary failures (network, timeout, 429, 5xx, a body cut off).
  async function fetchBytes(
    url: string,
    name: string
  ): Promise<{ bytes: Uint8Array; lastModified: string | null }> {
    let attempt = 0;

    for (;;) {
      let response: DownloadResponse;
      let bytes: Uint8Array | null = null;
      try {
        response = await fetchImpl(url, {
          signal: AbortSignal.timeout(timeoutMs),
          headers: { 'User-Agent': GISTEMP_USER_AGENT },
        });
        // Reading the body is part of the download: a connection dropped half way through a
        // 26 MB file ("terminated") is retried like one that never connected.
        if (response.status === 200) {
          bytes = new Uint8Array(await response.arrayBuffer());
        }
      } catch (cause) {
        const timedOut =
          (cause as { name?: string } | null)?.name === 'TimeoutError';
        if (attempt >= maxRetries) {
          throw new GistempError(
            timedOut ? 'timeout' : 'network',
            timedOut
              ? `GISTEMP did not send ${name} in time`
              : `Could not download ${name} from GISTEMP`
          );
        }
        logger?.warn(
          { file: name, attempt: attempt + 1, timedOut },
          'GISTEMP download failed, retrying'
        );
        await sleep(retryBaseMs * 2 ** attempt);
        attempt += 1;
        continue;
      }

      if (bytes) {
        return {
          bytes,
          lastModified: isoDay(response.headers.get('last-modified')),
        };
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt >= maxRetries) {
          throw new GistempError(
            'server',
            `GISTEMP answered ${response.status} after ${maxRetries} retries`,
            response.status
          );
        }
        logger?.warn(
          { file: name, status: response.status, attempt: attempt + 1 },
          'GISTEMP failed, retrying'
        );
        await sleep(retryBaseMs * 2 ** attempt);
        attempt += 1;
        continue;
      }

      throw new GistempError(
        'unexpected_status',
        `GISTEMP answered ${response.status} for ${name}`,
        response.status
      );
    }
  }

  async function download(file: string): Promise<GistempFile> {
    const { bytes, lastModified } = await fetchBytes(
      new URL(file, baseUrl).toString(),
      file
    );
    try {
      return { data: gunzipSync(bytes), lastModified };
    } catch {
      throw new GistempError('invalid_file', `${file} is not a gzip file`);
    }
  }

  async function fetchText(url: string): Promise<GistempText> {
    const name = url.slice(url.lastIndexOf('/') + 1);
    const { bytes, lastModified } = await fetchBytes(url, name);
    return { text: new TextDecoder('utf-8').decode(bytes), lastModified };
  }

  return { download, fetchText };
}
