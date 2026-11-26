import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  createNasaPowerClient,
  type FetchLike,
  type FetchResponse,
} from './client';
import { NasaPowerError } from './errors';

const fixture = JSON.parse(
  readFileSync(
    path.join(__dirname, 'fixtures', 'monthly-ahmedabad-1981-2025.json'),
    'utf8'
  )
) as unknown;

const error422 = JSON.parse(
  readFileSync(
    path.join(__dirname, 'fixtures', 'error-422-end-date-out-of-range.json'),
    'utf8'
  )
) as unknown;

const reply = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {}
): FetchResponse => ({
  status,
  headers: { get: name => headers[name.toLowerCase()] ?? null },
  json: async () => body,
});

// A fake clock: sleeping moves time forward instantly, so timing can be asserted exactly.
function setup(responses: Array<FetchResponse | Error>, year = 2026) {
  let clock = Date.UTC(year, 10, 26);
  const sleeps: number[] = [];
  const urls: string[] = [];
  const startedAt: number[] = [];
  const queue = [...responses];

  const fetchImpl: FetchLike = async url => {
    urls.push(url);
    startedAt.push(clock);
    const next = queue.shift();
    if (!next) {
      throw new Error('the test ran out of replies');
    }
    if (next instanceof Error) {
      throw next;
    }
    return next;
  };
  const client = createNasaPowerClient({
    fetchImpl,
    sleep: async ms => {
      sleeps.push(ms);
      clock += ms;
    },
    now: () => new Date(clock),
    logger: { warn: jest.fn() },
  });
  return { client, urls, sleeps, startedAt };
}

const point = { lat: 23.03, lon: 72.58 };

describe('request', () => {
  it('asks for the whole history up to the CURRENT year, never a fixed year', async () => {
    const { client, urls } = setup([reply(200, fixture)], 2026);

    await client.fetchMonthly(point);

    const url = new URL(urls[0]);
    expect(url.origin + url.pathname).toBe(
      'https://power.larc.nasa.gov/api/temporal/monthly/point'
    );
    expect(url.searchParams.get('start')).toBe('1981');
    expect(url.searchParams.get('end')).toBe('2026');
    expect(url.searchParams.get('community')).toBe('RE');
    expect(url.searchParams.get('format')).toBe('JSON');
    expect(url.searchParams.get('latitude')).toBe('23.03');
    expect(url.searchParams.get('longitude')).toBe('72.58');
    expect(url.searchParams.get('parameters')).toBe(
      'T2M,PRECTOTCORR,RH2M,WS10M,ALLSKY_SFC_SW_DWN'
    );
  });

  it('moves the end year with the clock', async () => {
    const { client, urls } = setup([reply(200, fixture)], 2031);

    await client.fetchMonthly(point);

    expect(new URL(urls[0]).searchParams.get('end')).toBe('2031');
  });

  it('keeps a negative latitude exactly as given', async () => {
    const { client, urls } = setup([reply(200, fixture)]);

    await client.fetchMonthly({ lat: -33.87, lon: 151.21 });

    expect(new URL(urls[0]).searchParams.get('latitude')).toBe('-33.87');
  });

  it('returns the checked response', async () => {
    const { client } = setup([reply(200, fixture)]);

    const response = await client.fetchMonthly(point);

    expect(response.geometry.coordinates).toEqual([72.58, 23.03, 46.53]);
    expect(response.header.api.version).toBe('v2.10.1');
  });
});

describe('throttle', () => {
  it('waits at least 1.1 s between two requests, with no wait before the first', async () => {
    const { client, sleeps, startedAt } = setup([
      reply(200, fixture),
      reply(200, fixture),
      reply(200, fixture),
    ]);

    await client.fetchMonthly(point);
    await client.fetchMonthly(point);
    await client.fetchMonthly(point);

    expect(sleeps).toEqual([1100, 1100]);
    expect(startedAt[1] - startedAt[0]).toBeGreaterThanOrEqual(1100);
    expect(startedAt[2] - startedAt[1]).toBeGreaterThanOrEqual(1100);
  });
});

describe('retries', () => {
  it('retries HTTP 429, backing off 2 s then 4 s, and then succeeds', async () => {
    const { client, urls, sleeps } = setup([
      reply(429, {}),
      reply(429, {}),
      reply(200, fixture),
    ]);

    await client.fetchMonthly(point);

    expect(urls).toHaveLength(3);
    // Each retry is also spaced by the throttle, so only the larger wait is recorded in order.
    expect(sleeps.filter(ms => ms >= 2000)).toEqual([2000, 4000]);
  });

  it('obeys a Retry-After header', async () => {
    const { client, sleeps } = setup([
      reply(429, {}, { 'retry-after': '7' }),
      reply(200, fixture),
    ]);

    await client.fetchMonthly(point);

    expect(sleeps).toContain(7000);
  });

  it('caps an unreasonable Retry-After at 60 s', async () => {
    const { client, sleeps } = setup([
      reply(429, {}, { 'retry-after': '99999' }),
      reply(200, fixture),
    ]);

    await client.fetchMonthly(point);

    expect(Math.max(...sleeps)).toBe(60_000);
  });

  it('retries a 503 and a network failure', async () => {
    const { client, urls } = setup([
      reply(503, {}),
      new Error('socket hang up'),
      reply(200, fixture),
    ]);

    await client.fetchMonthly(point);

    expect(urls).toHaveLength(3);
  });

  it('gives up on a persistent 429 as "rate_limited" after 3 retries', async () => {
    const { client, urls } = setup(
      Array.from({ length: 4 }, () => reply(429, {}))
    );

    const error = await client.fetchMonthly(point).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NasaPowerError);
    expect((error as NasaPowerError).kind).toBe('rate_limited');
    expect((error as NasaPowerError).status).toBe(429);
    expect(urls).toHaveLength(4);
  });

  it('gives up on a persistent 500 as "server"', async () => {
    const { client } = setup(Array.from({ length: 4 }, () => reply(500, {})));

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'server',
    });
  });

  it('tells a timeout from a network failure', async () => {
    const timeout = Object.assign(new Error('timed out'), {
      name: 'TimeoutError',
    });
    const { client } = setup(Array.from({ length: 4 }, () => timeout));

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'timeout',
    });
  });

  it('gives up on a network failure as "network"', async () => {
    const { client } = setup(
      Array.from({ length: 4 }, () => new Error('ECONNRESET'))
    );

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'network',
    });
  });
});

describe('HTTP 422 (NASA rejected the request)', () => {
  it('steps the end year back once when the end date is out of range, then succeeds', async () => {
    const { client, urls } = setup(
      [reply(422, error422), reply(200, fixture)],
      2026
    );

    await client.fetchMonthly(point);

    expect(urls.map(url => new URL(url).searchParams.get('end'))).toEqual([
      '2026',
      '2025',
    ]);
  });

  it('does not keep stepping back: a second end-date 422 is an error', async () => {
    const { client, urls } = setup(
      [reply(422, error422), reply(422, error422)],
      2026
    );

    const error = await client.fetchMonthly(point).catch((e: unknown) => e);

    expect((error as NasaPowerError).kind).toBe('validation');
    expect(urls).toHaveLength(2);
  });

  it("does not retry any other 422, and passes NASA's own messages on", async () => {
    const { client, urls } = setup([
      reply(422, { header: 'failed', messages: ['Parameter X is not valid.'] }),
    ]);

    const error = await client.fetchMonthly(point).catch((e: unknown) => e);

    expect((error as NasaPowerError).kind).toBe('validation');
    expect((error as NasaPowerError).messages).toEqual([
      'Parameter X is not valid.',
    ]);
    expect(urls).toHaveLength(1);
  });

  it('copes with a 422 whose body is not JSON', async () => {
    const broken: FetchResponse = {
      status: 422,
      headers: { get: () => null },
      json: async () => {
        throw new Error('not json');
      },
    };
    const { client } = setup([broken]);

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'validation',
      messages: [],
    });
  });
});

describe('bad answers', () => {
  it('rejects a 200 that is not the shape we rely on, naming only the path', async () => {
    const { client } = setup([
      reply(200, { hello: 'world', secret: 'do-not-echo' }),
    ]);

    const error = (await client
      .fetchMonthly(point)
      .catch((e: unknown) => e)) as NasaPowerError;

    expect(error.kind).toBe('invalid_response');
    expect(error.message).toMatch(/not in the expected shape/);
    expect(error.message).not.toContain('do-not-echo');
  });

  it('rejects a 200 that is not JSON', async () => {
    const html: FetchResponse = {
      status: 200,
      headers: { get: () => null },
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    };
    const { client } = setup([html]);

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'invalid_response',
    });
  });

  it('does not retry an unexpected status such as 404', async () => {
    const { client, urls } = setup([reply(404, {})]);

    await expect(client.fetchMonthly(point)).rejects.toMatchObject({
      kind: 'unexpected_status',
      status: 404,
    });
    expect(urls).toHaveLength(1);
  });
});
