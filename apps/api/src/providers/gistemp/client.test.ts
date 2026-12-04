import { gzipSync } from 'node:zlib';

import {
  createGistempClient,
  GISTEMP_USER_AGENT,
  type DownloadResponse,
} from './client';
import { GistempError } from './errors';

function response(
  status: number,
  body: Uint8Array = new Uint8Array(),
  lastModified: string | null = null
): DownloadResponse {
  return {
    status,
    headers: {
      get: (header: string) =>
        header.toLowerCase() === 'last-modified' ? lastModified : null,
    },
    arrayBuffer: async () =>
      body.buffer.slice(
        body.byteOffset,
        body.byteOffset + body.byteLength
      ) as ArrayBuffer,
  };
}

const payload = new Uint8Array([0x43, 0x44, 0x46, 0x01, 7, 8, 9]);

function setup(responses: Array<DownloadResponse | Error>) {
  const fetchImpl = jest.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    if (next instanceof Error) throw next;
    return next;
  });
  const sleep = jest.fn(async () => undefined);
  const client = createGistempClient({
    fetchImpl,
    sleep,
    baseUrl: 'https://example.test/pub/gistemp/',
  });
  return { client, fetchImpl, sleep };
}

describe('createGistempClient', () => {
  it('downloads, gunzips and reads Last-Modified', async () => {
    const { client, fetchImpl } = setup([
      response(200, gzipSync(payload), 'Tue, 10 Nov 2026 13:55:43 GMT'),
    ]);

    const file = await client.download('gistemp250_GHCNv4.nc.gz');

    expect(fetchImpl).toHaveBeenCalledWith(
      'https://example.test/pub/gistemp/gistemp250_GHCNv4.nc.gz',
      expect.objectContaining({
        signal: expect.any(AbortSignal),
        headers: { 'User-Agent': GISTEMP_USER_AGENT },
      })
    );
    expect(Array.from(file.data)).toEqual(Array.from(payload));
    expect(file.lastModified).toBe('2026-11-10');
  });

  it('leaves lastModified null when the header is missing or broken', async () => {
    const { client } = setup([
      response(200, gzipSync(payload)),
      response(200, gzipSync(payload), 'not a date'),
    ]);

    expect((await client.download('a.nc.gz')).lastModified).toBeNull();
    expect((await client.download('a.nc.gz')).lastModified).toBeNull();
  });

  it('retries 5xx and network errors with exponential backoff', async () => {
    const { client, sleep, fetchImpl } = setup([
      response(503),
      new TypeError('fetch failed'),
      response(200, gzipSync(payload)),
    ]);

    await client.download('a.nc.gz');

    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[2000], [4000]]);
  });

  it('retries when the connection drops while the body is read', async () => {
    const broken: DownloadResponse = {
      ...response(200),
      arrayBuffer: async () => {
        throw new TypeError('terminated');
      },
    };
    const { client, fetchImpl, sleep } = setup([
      broken,
      response(200, gzipSync(payload)),
    ]);

    const file = await client.download('a.nc.gz');

    expect(Array.from(file.data)).toEqual(Array.from(payload));
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls).toEqual([[2000]]);
  });

  it('gives up after the retries', async () => {
    const { client } = setup([
      response(500),
      response(500),
      response(500),
      response(500),
    ]);

    await expect(client.download('a.nc.gz')).rejects.toMatchObject({
      kind: 'server',
      status: 500,
    });
  });

  it('reports a timeout once retries run out', async () => {
    const timeout = Object.assign(new Error('timed out'), {
      name: 'TimeoutError',
    });
    const { client } = setup([timeout, timeout, timeout, timeout]);

    await expect(client.download('a.nc.gz')).rejects.toMatchObject({
      kind: 'timeout',
    });
  });

  it('does not retry a 404', async () => {
    const { client, fetchImpl } = setup([response(404)]);

    await expect(client.download('a.nc.gz')).rejects.toMatchObject({
      kind: 'unexpected_status',
      status: 404,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects a body that is not gzip', async () => {
    const { client } = setup([response(200, payload)]);

    await expect(client.download('a.nc.gz')).rejects.toBeInstanceOf(
      GistempError
    );
  });
});

describe('fetchText', () => {
  it('reads a text file from a full URL with the same retries', async () => {
    const csv = new TextEncoder().encode(
      'Land-Ocean: Global Means\nYear,Jan\n'
    );
    const { client, fetchImpl, sleep } = setup([
      response(503),
      response(200, csv, 'Wed, 12 Nov 2026 10:00:00 GMT'),
    ]);

    const file = await client.fetchText(
      'https://example.test/gistemp/tabledata_v4/GLB.Ts+dSST.csv'
    );

    expect(file).toEqual({
      text: 'Land-Ocean: Global Means\nYear,Jan\n',
      lastModified: '2026-11-12',
    });
    expect(fetchImpl).toHaveBeenLastCalledWith(
      'https://example.test/gistemp/tabledata_v4/GLB.Ts+dSST.csv',
      expect.objectContaining({
        headers: { 'User-Agent': GISTEMP_USER_AGENT },
      })
    );
    expect(sleep.mock.calls).toEqual([[2000]]);
  });

  it('names the file in errors', async () => {
    const { client } = setup([response(404)]);

    await expect(
      client.fetchText('https://example.test/x/GLB.Ts+dSST.csv')
    ).rejects.toThrow('GISTEMP answered 404 for GLB.Ts+dSST.csv');
  });
});
