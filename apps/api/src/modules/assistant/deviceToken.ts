import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// A device token is "v1.<device id>.<signature>". Only the server knows the secret, so the app can
// keep and send a token but cannot make one up, and changing the id breaks the signature.
const VERSION = 'v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function sign(secret: string, value: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function newDeviceId(): string {
  return randomUUID();
}

export function issueToken(secret: string, deviceId: string): string {
  return `${VERSION}.${deviceId}.${sign(secret, `device:${deviceId}`)}`;
}

// Returns the device id, or null for anything that is not a token we signed.
export function verifyToken(secret: string, token: unknown): string | null {
  if (typeof token !== 'string' || token.length > 200) return null;
  const [version, deviceId, signature, ...rest] = token.split('.');
  if (version !== VERSION || !deviceId || !signature || rest.length > 0) {
    return null;
  }
  if (!UUID.test(deviceId)) return null;

  const expected = Buffer.from(sign(secret, `device:${deviceId}`));
  const given = Buffer.from(signature);
  // Compared in constant time, so the response time gives nothing away.
  return expected.length === given.length && timingSafeEqual(expected, given)
    ? deviceId
    : null;
}

// The phone's own id (iOS Keychain UUID, Android ANDROID_ID) is stored only as this keyed hash,
// so the same phone always maps to the same device row, but the id cannot be read back.
export function hashHardwareId(
  secret: string,
  platform: string,
  hardwareId: string
): string {
  return sign(secret, `hardware:${platform}:${hardwareId.toLowerCase()}`);
}
