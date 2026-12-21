import type { Logger } from '../../config/logger';

import { ERA5_ARCHIVE_URL, ERA5_DATASETS } from './datasets';
import { Era5Error } from './errors';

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

export interface GeoPoint {
  lat: number;
  lon: number;
}

// The daily arrays, in the same order as `time`. A null is a day the archive has no value for.
export interface Era5DailyResponse {
  time: string[];
  precipitation_sum: (number | null)[];
  relative_humidity_2m_mean: (number | null)[];
}

export interface Era5ClientOptions {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  // Open-Meteo asks for fair use. One request at a time, at least this far apart.
  minIntervalMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
  // How long to wait after a 429. The limits are per minute and per hour, so seconds are not enough.
  rateLimitDelayMs?: number;
  timeoutMs?: number;
  logger?: Pick<Logger, 'warn'>;
}

export interface Era5Client {
  // Daily values for one place, from `start` to `end` (both YYYY-MM-DD, both included).
  fetchDaily(
    point: GeoPoint,
    start: string,
    end: string
  ): Promise<Era5DailyResponse>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isNumberOrNullArray = (value: unknown): value is (number | null)[] =>
  Array.isArray(value) &&
  value.every(item => item === null || typeof item === 'number');

// Checks the parts of the answer we rely on. Anything else is refused, never guessed.
export function isDailyResponse(
  body: unknown
): body is { daily: Era5DailyResponse } {
  if (!isObject(body) || !isObject(body.daily)) {
    return false;
  }
  const { time, precipitation_sum, relative_humidity_2m_mean } = body.daily;
  return (
    Array.isArray(time) &&
    time.every(day => typeof day === 'string') &&
    isNumberOrNullArray(precipitation_sum) &&
    isNumberOrNullArray(relative_humidity_2m_mean) &&
    precipitation_sum.length === time.length &&
    relative_humidity_2m_mean.length === time.length
  );
}

export function createEra5Client(options: Era5ClientOptions = {}): Era5Client {
  const {
    baseUrl = ERA5_ARCHIVE_URL,
    fetchImpl = fetch as FetchLike,
    sleep = defaultSleep,
    minIntervalMs = 1000,
    maxRetries = 3,
    retryBaseMs = 2000,
    rateLimitDelayMs = 60_000,
    timeoutMs = 60_000,
    logger,
  } = options;

  let lastRequestStartedAt = Number.NEGATIVE_INFINITY;

  async function throttle(): Promise<void> {
    const wait = lastRequestStartedAt + minIntervalMs - Date.now();
    if (wait > 0) {
      await sleep(wait);
    }
    lastRequestStartedAt = Date.now();
  }

  function buildUrl(point: GeoPoint, start: string, end: string): string {
    const params = new URLSearchParams({
      latitude: String(point.lat),
      longitude: String(point.lon),
      start_date: start,
      end_date: end,
      daily: ERA5_DATASETS.map(dataset => dataset.parameter).join(','),
      timezone: 'UTC',
    });
    return `${baseUrl}?${params.toString()}`;
  }

  // A 429 waits for what Retry-After says, or a minute longer each time. A 5xx backs off in seconds.
  function retryDelay(response: FetchResponse, attempt: number): number {
    if (response.status !== 429) {
      return retryBaseMs * 2 ** attempt;
    }
    const seconds = Number(response.headers.get('retry-after') ?? NaN);
    return Number.isFinite(seconds) && seconds > 0
      ? seconds * 1000
      : rateLimitDelayMs * (attempt + 1);
  }

  async function fetchDaily(
    point: GeoPoint,
    start: string,
    end: string
  ): Promise<Era5DailyResponse> {
    const url = buildUrl(point, start, end);
    let attempt = 0;

    for (;;) {
      await throttle();

      let response: FetchResponse;
      try {
        response = await fetchImpl(url, {
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (cause) {
        const timedOut =
          (cause as { name?: string } | null)?.name === 'TimeoutError';
        if (attempt >= maxRetries) {
          throw new Era5Error(
            timedOut ? 'timeout' : 'network',
            timedOut
              ? 'Open-Meteo did not answer in time'
              : 'Could not reach Open-Meteo'
          );
        }
        logger?.warn(
          { attempt: attempt + 1, timedOut },
          'Open-Meteo request failed, retrying'
        );
        await sleep(retryBaseMs * 2 ** attempt);
        attempt += 1;
        continue;
      }

      if (response.status === 200) {
        const body = await response.json().catch(() => null);
        if (!isDailyResponse(body)) {
          throw new Era5Error(
            'invalid_response',
            'Open-Meteo answered, but not with the daily values we expect'
          );
        }
        return body.daily;
      }

      if (response.status === 429 || response.status >= 500) {
        if (attempt >= maxRetries) {
          throw new Era5Error(
            'server',
            `Open-Meteo answered ${response.status} after ${maxRetries} retries`,
            response.status
          );
        }
        logger?.warn(
          { status: response.status, attempt: attempt + 1 },
          'Open-Meteo failed, retrying'
        );
        await sleep(retryDelay(response, attempt));
        attempt += 1;
        continue;
      }

      throw new Era5Error(
        'unexpected_status',
        `Open-Meteo answered ${response.status}`,
        response.status
      );
    }
  }

  return { fetchDaily };
}
