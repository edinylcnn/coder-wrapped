import crypto from 'node:crypto';
import { parseCookies } from './http.js';

export const SESSION_COOKIE = 'gw_session';

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set');
  return crypto.createHash('sha256').update(secret).digest();
}

// AES-256-GCM so the OAuth token in the cookie is neither readable nor forgeable.
export function seal(obj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, data]).toString('base64url');
}

export function unseal(str) {
  try {
    const buf = Buffer.from(str, 'base64url');
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    decipher.setAuthTag(tag);
    const out = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    return JSON.parse(out);
  } catch {
    return null;
  }
}

// Returns { token, login } or null.
export function getSession(req) {
  if (!process.env.SESSION_SECRET) return null;
  const raw = parseCookies(req)[SESSION_COOKIE];
  if (!raw) return null;
  const s = unseal(raw);
  if (!s || !s.token || !s.login) return null;
  return s;
}
