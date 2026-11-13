// HMAC request signing for the ingest web trigger. Forge does not authenticate
// web trigger calls, so every request must carry:
//   X-NMR-Timestamp: unix seconds
//   X-NMR-Signature: sha256=<hex HMAC-SHA256(secret, `${timestamp}.${rawBody}`)>
import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto';

export const MAX_SKEW_SECONDS = 300;

export function sign(secret, timestamp, body) {
  return 'sha256=' + createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

export function newSecret() {
  return randomBytes(32).toString('hex');
}

export function header(headers, name) {
  if (!headers) return null;
  const want = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === want) return Array.isArray(v) ? v[0] : v;
  }
  return null;
}

/** Returns null when valid, otherwise a short reason (logged, never returned to the caller). */
export function verify(secret, headers, body, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!secret) return 'ingest secret not configured';
  const ts = header(headers, 'x-nmr-timestamp');
  const sig = header(headers, 'x-nmr-signature');
  if (!ts || !sig) return 'missing signature headers';
  const t = Number(ts);
  if (!Number.isInteger(t)) return 'bad timestamp';
  if (Math.abs(nowSeconds - t) > MAX_SKEW_SECONDS) return 'timestamp outside allowed window';
  const expected = Buffer.from(sign(secret, ts, body || ''));
  const got = Buffer.from(String(sig));
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return 'signature mismatch';
  return null;
}

/** Like verify(), but accepts a request signed with any of the configured secrets. */
export function verifyAny(secrets, headers, body, nowSeconds = Math.floor(Date.now() / 1000)) {
  const usable = (secrets || []).filter(Boolean);
  if (!usable.length) return 'ingest secret not configured';
  let problem = null;
  for (const s of usable) {
    problem = verify(s, headers, body, nowSeconds);
    if (!problem) return null;
  }
  return problem;
}
