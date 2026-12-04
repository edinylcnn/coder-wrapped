// Consent-based battles: one person invites, the other signs in and accepts.
// Nothing about the invitee is shown or computed until they accept.
import crypto from 'node:crypto';
import { kvGet, kvSet, kvDel } from './store.js';
import { getWrapped } from './wrapped.js';

const TTL = 60 * 60 * 24 * 30; // 30 days
const key = (code) => `gw:battle:${code}`;
export const CODE_RE = /^[a-z0-9]{10}$/;

export function newCode() {
  return crypto.randomBytes(8).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').padEnd(10, '0').slice(0, 10);
}

export async function createBattle(from, year) {
  const code = newCode();
  await kvSet(key(code), { code, from, to: null, year, status: 'open', createdAt: new Date().toISOString() }, TTL);
  return code;
}

export const getBattle = (code) => kvGet(key(code));

export async function acceptBattle(b, login) {
  const next = { ...b, to: login, status: 'accepted', acceptedAt: new Date().toISOString() };
  await kvSet(key(b.code), next, TTL);
  return next;
}

export const deleteBattle = (code) => kvDel(key(code));

/** Public numbers only, for two people who both agreed. */
export async function battleResult(b, token) {
  const [a, c] = await Promise.all([getWrapped(token, b.from, b.year, false), getWrapped(token, b.to, b.year, false)]);
  const rows = [
    ['contributions', a.totals.contributions, c.totals.contributions],
    ['commits', a.totals.commits, c.totals.commits],
    ['prs', a.totals.prs, c.totals.prs],
    ['streak', a.days.longestStreak.length, c.days.longestStreak.length],
    ['active', a.days.active, c.days.active],
    ['stars', a.starsTotal, c.starsTotal],
  ];
  let sa = 0;
  let sb = 0;
  for (const [, x, y] of rows) {
    if (x > y) sa++;
    else if (y > x) sb++;
  }
  const who = (d) => ({ login: d.user.login, name: d.user.name || d.user.login, avatarUrl: d.user.avatarUrl });
  return { year: b.year, a: who(a), b: who(c), rows, sa, sb };
}
