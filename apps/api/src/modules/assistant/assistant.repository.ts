import type { Pool } from 'pg';

export type FinishedStatus = 'answered' | 'declined' | 'failed';

export type Reservation =
  | { ok: true; requestId: string }
  | { ok: false; reason: 'busy' | 'limit' };

export interface TokenUsage {
  input: number;
  output: number;
}

export type DevicePlatform = 'ios' | 'android';

export interface AssistantRepository {
  // The id of the phone's device row: the existing one if the phone is known (a reinstall), else newId.
  findOrCreateDevice(
    newId: string,
    platform: DevicePlatform,
    hardwareHash: string
  ): Promise<string>;
  deviceExists(id: string): Promise<boolean>;
  // Checks "one at a time" and the daily limit, and records a pending question, as one step.
  reserve(deviceId: string, limit: number): Promise<Reservation>;
  finish(
    requestId: string,
    status: FinishedStatus,
    usage: TokenUsage | null
  ): Promise<void>;
  countedTimes(deviceId: string): Promise<Date[]>;
  cleanUp(): Promise<void>;
}

// A question still running after this long is not "in progress" any more (the server stopped, say).
const PENDING_SECONDS = 60;
const COUNTED = `status IN ('answered', 'declined')`;
const LAST_DAY = `created_at > now() - interval '24 hours'`;

export function createAssistantRepository(pool: Pool): AssistantRepository {
  return {
    async findOrCreateDevice(newId, platform, hardwareHash) {
      // One statement, so two registrations of the same phone at once still give one row.
      // The no-op update makes RETURNING give back the existing row's id.
      const { rows } = await pool.query<{ id: string }>(
        `INSERT INTO assistant_devices (id, platform, hardware_hash) VALUES ($1, $2, $3)
         ON CONFLICT (hardware_hash) DO UPDATE SET hardware_hash = EXCLUDED.hardware_hash
         RETURNING id`,
        [newId, platform, hardwareHash]
      );
      const id = rows[0]?.id;
      if (id === undefined) throw new Error('Device upsert returned no row');
      return id;
    },

    async deviceExists(id) {
      const { rowCount } = await pool.query(
        'SELECT 1 FROM assistant_devices WHERE id = $1',
        [id]
      );
      return (rowCount ?? 0) > 0;
    },

    async reserve(deviceId, limit) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Two questions from one device at the same moment wait for each other here,
        // so both cannot see "9 used" and both go through.
        await client.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [deviceId]
        );
        const { rows } = await client.query<{ used: string; busy: string }>(
          `SELECT
             count(*) FILTER (WHERE ${COUNTED}) AS used,
             count(*) FILTER (
               WHERE status = 'pending' AND created_at > now() - make_interval(secs => $2)
             ) AS busy
           FROM assistant_requests
           WHERE device_id = $1 AND ${LAST_DAY}`,
          [deviceId, PENDING_SECONDS]
        );
        const used = Number(rows[0]?.used ?? 0);
        const busy = Number(rows[0]?.busy ?? 0);
        if (busy > 0 || used >= limit) {
          await client.query('ROLLBACK');
          return { ok: false, reason: busy > 0 ? 'busy' : 'limit' };
        }
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO assistant_requests (device_id, status) VALUES ($1, 'pending') RETURNING id`,
          [deviceId]
        );
        await client.query('COMMIT');
        return { ok: true, requestId: String(inserted.rows[0]?.id) };
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },

    async finish(requestId, status, usage) {
      await pool.query(
        `UPDATE assistant_requests SET status = $2, input_tokens = $3, output_tokens = $4
         WHERE id = $1`,
        [requestId, status, usage?.input ?? null, usage?.output ?? null]
      );
    },

    async countedTimes(deviceId) {
      const { rows } = await pool.query<{ created_at: Date }>(
        `SELECT created_at FROM assistant_requests
         WHERE device_id = $1 AND ${COUNTED} AND ${LAST_DAY}
         ORDER BY created_at`,
        [deviceId]
      );
      return rows.map(row => row.created_at);
    },

    async cleanUp() {
      await pool.query(
        `DELETE FROM assistant_requests WHERE created_at < now() - interval '30 days'`
      );
      await pool.query(
        `UPDATE assistant_requests SET status = 'failed'
         WHERE status = 'pending' AND created_at < now() - interval '10 minutes'`
      );
    },
  };
}
