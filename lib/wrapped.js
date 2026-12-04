import { fetchRaw } from './github.js';
import { computeStats } from './stats.js';
import { features, nearest } from './features.js';
import { getPool } from './store.js';

export const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const MIN_PERCENTILE = 30; // pool members needed before we show a percentile
const MIN_TWINS = 5;

// Percentile and twin come only from people who opted in to the pool.
async function enrich(data) {
  const pool = await getPool(data.year).catch(() => []);
  const others = pool.filter((m) => m.login.toLowerCase() !== data.user.login.toLowerCase());
  if (pool.length >= MIN_PERCENTILE && data.totals.contributions > 0) {
    const below = pool.filter((m) => m.contributions < data.totals.contributions).length;
    data.percentile = { top: Math.max(1, Math.round(100 - (below / pool.length) * 100)), sample: pool.length };
  }
  if (others.length >= MIN_TWINS) {
    const twin = nearest(features(data), others, data.user.login);
    if (twin) data.twin = { login: twin.login, name: twin.name, avatarUrl: twin.avatarUrl };
  }
  data.poolSize = pool.length;
  return data;
}

const cache = new Map(); // key -> { at, data }
const TTL = 60 * 60 * 1000;

/** Fetches and computes a Wrapped, with a per-instance in-memory cache. */
export async function getWrapped(token, login, year, includePrivate) {
  const key = `${login.toLowerCase()}:${year}:${includePrivate ? 'p' : 'o'}`;
  const hit = cache.get(key);
  // Stats are cached; pool-based extras are recomputed (the pool changes as people join).
  if (hit && Date.now() - hit.at < TTL) return enrich(structuredClone(hit.data));
  const raw = await fetchRaw(token, login, year, { includePrivate });
  const base = computeStats(raw, { includePrivate });
  // Never cache a result that hit GitHub's search rate limit: it is missing data.
  if (!base.sampleLimited) cache.set(key, { at: Date.now(), data: base });
  const data = await enrich(structuredClone(base));
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return data;
}
