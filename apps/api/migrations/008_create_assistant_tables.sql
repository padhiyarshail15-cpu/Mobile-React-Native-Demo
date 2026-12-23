-- Ask Climate AI limits (docs/climatelens/ASK_AI_PLAN.md). No question or answer text is linked to a device.

-- One row per app install. The app proves it owns an id with a token signed by the server.
CREATE TABLE assistant_devices (
  id         uuid        PRIMARY KEY,
  -- HMAC of the IP address that asked for the token, to limit new tokens per IP. Never the IP itself.
  ip_hash    text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_devices_ip_hash_created_at ON assistant_devices (ip_hash, created_at);

-- One row per question. answered and declined questions count towards the daily limit; failed ones and
-- answers served from the cache do not.
CREATE TABLE assistant_requests (
  id            bigserial   PRIMARY KEY,
  device_id     uuid        NOT NULL REFERENCES assistant_devices (id) ON DELETE CASCADE,
  status        text        NOT NULL CHECK (status IN ('pending', 'answered', 'declined', 'failed')),
  cached        boolean     NOT NULL DEFAULT false,
  input_tokens  int,
  output_tokens int,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX assistant_requests_device_id_created_at ON assistant_requests (device_id, created_at);

-- Answers to a first question about a place, shared by every device for 24 hours.
-- key is a SHA-256 of model, place and question, so the question text is not stored.
CREATE TABLE assistant_answer_cache (
  key        text        PRIMARY KEY,
  answer     jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Only our backend reads these tables; RLS with no policies keeps Supabase's public API out.
ALTER TABLE assistant_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_answer_cache ENABLE ROW LEVEL SECURITY;
