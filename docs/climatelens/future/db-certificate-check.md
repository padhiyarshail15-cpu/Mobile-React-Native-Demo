# Database certificate check (do before the public release)

**Status: planned, not built.** Written 2026-12-23. Do it in W8D1 (security and readiness), before the app is released
to the public.

## Why

The API connects to Supabase over TLS, so the password and the data are encrypted. It does **not** check the server's
certificate ([`apps/api/src/database/pool.ts`](../../../apps/api/src/database/pool.ts)):

```ts
// Supabase's pooler certificate chain is not in Node's trust store, so
// the connection is encrypted but the certificate is not verified.
ssl: LOCAL_HOSTS.has(hostname) ? false : { rejectUnauthorized: false },
```

So the API trusts whichever server answers. Someone on the network path between Render (Singapore) and Supabase could
pretend to be the database: read the password and every query, or send back false climate numbers. It is unlikely,
but the fix is small, and the cost of it happening is high.

**Goal:** the API connects only when the server proves it is Supabase, with a certificate signed by Supabase's own
certificate authority (CA). If the check fails, the API refuses to connect and does not fall back to an unchecked
connection.

## The plan

### 1. Get Supabase's CA certificate

- Supabase Dashboard → Project Settings → Database → **SSL Configuration** → **Download certificate**. Today it is
  named `prod-ca-2021.crt`.
- Save it as `apps/api/certs/supabase-ca.crt` and **commit it**. A CA certificate is public, not a secret: it holds no
  key and only lets the API recognise Supabase. Leave the password out of everything else as before.
- Write down its expiry date: `openssl x509 -in apps/api/certs/supabase-ca.crt -noout -enddate`. Add a calendar
  reminder a month before.

### 2. Check that the pooler's certificate matches (a 10-minute spike, first)

The API uses the **session pooler** (`aws-0-<region>.pooler.supabase.com:5432`), not the direct host. Before changing
code, confirm that the pooler's certificate chain ends at the downloaded CA and that its name matches the pooler host:

```bash
openssl s_client -starttls postgres -connect aws-0-REGION.pooler.supabase.com:5432 \
  -CAfile apps/api/certs/supabase-ca.crt -verify_hostname aws-0-REGION.pooler.supabase.com </dev/null 2>/dev/null \
  | grep -E "Verify return code|subject="
```

- `Verify return code: 0 (ok)` → go on with step 3.
- Anything else: the pooler uses another chain or name. Then check Supabase's current SSL docs. Options: use the CA
  they name for the pooler, or verify the chain but give the expected name with `servername`. Do **not** go back to
  `rejectUnauthorized: false`. Record what was found here.

### 3. Change `createPool` ([`apps/api/src/database/pool.ts`](../../../apps/api/src/database/pool.ts))

```ts
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Same folder from src/database and dist/database: apps/api/certs.
const CA_PATH = path.join(__dirname, '../../certs/supabase-ca.crt');

function sslFor(hostname: string, verify: boolean) {
  if (LOCAL_HOSTS.has(hostname)) return false; // local Postgres in development
  if (!verify) return { rejectUnauthorized: false }; // emergency switch only, see step 4
  return { ca: readFileSync(CA_PATH, 'utf8'), rejectUnauthorized: true };
}
```

- `createPool(databaseUrl, logger, { verifyCertificate })` passes `ssl: sslFor(hostname, verifyCertificate)`.
- If the file is missing, `readFileSync` throws at startup. That is intended: the server must not start with an
  unchecked connection by mistake.
- All callers already go through `createPool`: `server.ts`, `migrate.ts`, `seed.ts` and the `ingest*.ts` scripts. So
  migrations and data imports from a laptop are checked too.

### 4. Settings ([`apps/api/src/config/env.ts`](../../../apps/api/src/config/env.ts) and `.env.example`)

- `DATABASE_SSL_VERIFY`: `'true' | 'false'`, default `'true'`, read like `ASSISTANT_ENABLED`. Setting it to `false` on
  Render turns the check off without a deploy, if the check ever breaks production (for example, when Supabase changes
  its certificate). Log a `warn` at startup whenever it is `false`, so it isn't left off by accident.
- **Reject `sslmode` in `DATABASE_URL`.** `pg` reads `?sslmode=…` from the URL, and that replaces the `ssl` object
  above without any warning. Add a check in `env.ts`: a URL containing `sslmode` fails with "remove sslmode from
  DATABASE_URL; TLS is set in pool.ts".

### 5. Supabase setting

Supabase Dashboard → Database → SSL Configuration → turn on **Enforce SSL on incoming connections**. Then no client
can connect without TLS, even by mistake.

### 6. Make sure the certificate is deployed

- `render.yaml` builds from the whole repository and runs `node apps/api/dist/server.js`, so `apps/api/certs/` is there
  at runtime. `tsc` does not copy it, and does not need to, because `CA_PATH` points from `dist/database` back to
  `apps/api/certs`.
- `apps/api/**` is already in the `buildFilter`, so committing the certificate triggers a deploy.

## How to check it works

1. Locally, against Supabase: `yarn workspace api dev` starts. `GET /api/v1/health` and `GET /api/v1/locations/popular`
   work.
2. Confirm the connection is encrypted, from the API's own connection:
   ```sql
   SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid();
   ```
   Expect `ssl = true` and `TLSv1.3` (or `TLSv1.2`).
3. **Negative test**: point `CA_PATH` at any other CA (for example one from the macOS keychain). Startup must fail with a
   certificate error such as `self-signed certificate in certificate chain`. Put the right file back.
4. `yarn workspace api migrate` still works (it uses the same `createPool`).
5. On Render, after the deploy: the logs show no SSL warning, `/api/v1/health` is OK, and one Ask AI question works.
6. `yarn typecheck`, `yarn lint`, `yarn format:check`.

Tests: `sslFor` (local → no TLS; verify → `ca` set and `rejectUnauthorized: true`; off → the warning) and the `sslmode`
check would normally get unit tests next to `src/config/env.test.ts`.

## Files that will change

| File                                                                 | Change                                                           |
| -------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `apps/api/certs/supabase-ca.crt`                                     | new: Supabase's CA certificate (public)                          |
| `apps/api/src/database/pool.ts`                                      | check the certificate; `sslFor()`                                |
| `apps/api/src/config/env.ts`, `apps/api/.env.example`                | `DATABASE_SSL_VERIFY`; refuse `sslmode` in the URL               |
| `apps/api/src/server.ts` and the scripts in `apps/api/src/database/` | pass `verifyCertificate` to `createPool`                         |
| `apps/api/README.md`                                                 | where the certificate comes from, and what to do when it expires |

## Related, also before the public release (separate tasks)

- **A database login just for the API.** The API now logs in as the `postgres` owner. Create a `climatelens_api` role
  that can only read and write the tables the API uses. Keep the owner URL for migrations and imports, on a laptop
  only.
- **Network restrictions in Supabase.** Allow only Render's outgoing IPs for Singapore and your own IP.
- **If the URL ever leaks:** reset the database password in Supabase, then update `apps/api/.env` and `DATABASE_URL` on
  Render.
