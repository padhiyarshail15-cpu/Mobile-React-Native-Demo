import type { Logger } from '../../config/logger';

import {
  NASA_POWER_COMMUNITY,
  NASA_POWER_PARAMETERS,
  NASA_POWER_START_YEAR,
} from './datasets';
import { NasaPowerError } from './errors';
import {
  powerMonthlyResponseSchema,
  type PowerMonthlyResponse,
} from './schema';

export interface GeoPoint {
  lat: number;
  lon: number;
}

// The small part of fetch's Response that we use, so tests can pass plain objects.
export interface FetchResponse {
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
}
export type FetchLike = (
  url: string,
  init: { signal: AbortSignal }
) => Promise<FetchResponse>;

export interface NasaPowerClientOptions {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  // The clock decides the end year of every request, so nothing is hard-coded.
  now?: () => Date;
  // NASA publishes no rate limit. We send one request at a time, at least this far apart.
  minIntervalMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
  timeoutMs?: number;
  logger?: Pick<Logger, 'warn'>;
}

export interface NasaPowerClient {
  fetchMonthly(point: GeoPoint): Promise<PowerMonthlyResponse>;
}

const DEFAULT_BASE_URL =
  'https://power.larc.nasa.gov/api/temporal/monthly/point';
const MAX_RETRY_DELAY_MS = 60_000;

const defaultSleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

export function createNasaPowerClient(
  options: NasaPowerClientOptions = {}
): NasaPowerClient {
  const {
    baseUrl = DEFAULT_BASE_URL,
    fetchImpl = fetch as FetchLike,
    sleep = defaultSleep,
    now = () => new Date(),
    minIntervalMs = 1100,
    maxRetries = 3,
    retryBaseMs = 2000,
    timeoutMs = 30_000,
    logger,
  } = options;

  let lastRequestStartedAt = Number.NEGATIVE_INFINITY;

  // Retries go through here too, so they are spaced out like any other request.
  async function throttle(): Promise<void> {
    const wait = lastRequestStartedAt + minIntervalMs - now().getTime();
    if (wait > 0) {
      await sleep(wait);
    }
    lastRequestStartedAt = now().getTime();
  }

  function buildUrl(point: GeoPoint, endYear: number): string {
    const params = new URLSearchParams({
      parameters: NASA_POWER_PARAMETERS.join(','),
      community: NASA_POWER_COMMUNITY,
      // Named parameters, so longitude and latitude can never be swapped.
      longitude: String(point.lon),
      latitude: String(point.lat),
      start: String(NASA_POWER_START_YEAR),
      end: String(endYear),
      format: 'JSON',
    });
    return `${baseUrl}?${params.toString()}`;
  }

  // Retry-After (seconds) wins when NASA sends it; otherwise exponential backoff: 2 s, 4 s, 8 s.
  function retryDelay(response: FetchResponse | null, attempt: number): number {
    const header = response?.headers.get('retry-after');
    const seconds =
      header === null || header === undefined ? NaN : Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(retryBaseMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
  }

  async function readMessages(response: FetchResponse): Promise<string[]> {
    try {
      const body = (await response.json()) as { messages?: unknown };
      return Array.isArray(body.messages)
        ? body.messages.filter((m): m is string => typeof m === 'string')
        : [];
    } catch {
      return [];
    }
  }

  async function fetchMonthly(point: GeoPoint): Promise<PowerMonthlyResponse> {
    let endYear = now().getUTCFullYear();
    let endYearLowered = false;
    let attempt = 0;

    for (;;) {
      await throttle();

      let response: FetchResponse;
      try {
        response = await fetchImpl(buildUrl(point, endYear), {
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (cause) {
        const timedOut =
          (cause as { name?: string } | null)?.name === 'TimeoutError';
        if (attempt >= maxRetries) {
          throw new NasaPowerError(
            timedOut ? 'timeout' : 'network',
            timedOut
              ? 'NASA POWER did not answer in time'
              : 'Could not reach NASA POWER'
          );
        }
        logger?.warn(
          { attempt: attempt + 1, timedOut },
          'NASA POWER request failed, retrying'
        );
        await sleep(retryDelay(null, attempt));
        attempt += 1;
        continue;
      }

      if (response.status === 200) {
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new NasaPowerError(
            'invalid_response',
            'NASA POWER answered 200 with something that is not JSON'
          );
        }
        const parsed = powerMonthlyResponseSchema.safeParse(body);
        if (!parsed.success) {
          // Paths only: the response body is never copied into an error message.
          const where = parsed.error.issues
            .slice(0, 3)
            .map(issue => issue.path.join('.') || 'response')
            .join(', ');
          throw new NasaPowerError(
            'invalid_response',
            `NASA POWER response is not in the expected shape (${where})`
          );
        }
        return parsed.data;
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt >= maxRetries) {
          throw new NasaPowerError(
            response.status === 429 ? 'rate_limited' : 'server',
            `NASA POWER answered ${response.status} after ${maxRetries} retries`,
            response.status
          );
        }
        logger?.warn(
          { status: response.status, attempt: attempt + 1 },
          'NASA POWER asked us to slow down or failed, retrying'
        );
        await sleep(retryDelay(response, attempt));
        attempt += 1;
        continue;
      }

      if (response.status === 422) {
        const messages = await readMessages(response);
        // "End date out of range": the current year is not published yet (for example right after
        // New Year, or a clock a little ahead). Stepping back one year is the one safe recovery.
        const endIsTooLate = messages.some(message =>
          /end date/i.test(message)
        );
        if (
          endIsTooLate &&
          !endYearLowered &&
          endYear > NASA_POWER_START_YEAR
        ) {
          endYear -= 1;
          endYearLowered = true;
          continue;
        }
        throw new NasaPowerError(
          'validation',
          'NASA POWER rejected the request',
          422,
          messages
        );
      }

      throw new NasaPowerError(
        'unexpected_status',
        `NASA POWER answered ${response.status}`,
        response.status
      );
    }
  }

  return { fetchMonthly };
}
