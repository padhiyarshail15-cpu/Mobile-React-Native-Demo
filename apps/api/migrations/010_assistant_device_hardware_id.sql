-- Ask AI now knows a phone by an id the phone keeps across reinstalls (iOS: a UUID in the Keychain,
-- Android: ANDROID_ID), so reinstalling the app no longer gives new questions. The per-IP limits are gone.
-- Only an HMAC of that id is stored, never the id itself.

-- The rows so far are test data. Their requests go with them (ON DELETE CASCADE); old tokens then get
-- 401 and the app registers again.
DELETE FROM assistant_devices;

ALTER TABLE assistant_devices DROP COLUMN ip_hash;
ALTER TABLE assistant_devices
  ADD COLUMN platform text NOT NULL CHECK (platform IN ('ios', 'android')),
  ADD COLUMN hardware_hash text NOT NULL UNIQUE;
