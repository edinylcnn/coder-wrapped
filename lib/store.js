// Opt-in pool: only people who sign in and choose "add me" are stored.
// Backend: Upstash Redis REST (UPSTASH_REDIS_REST_URL/TOKEN) in production,
// a JSON file under .data/ for local development.
import fs from 'node:fs/promises';
import path from 'node:path';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const key = (year) => `gw:pool:${year}`;

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error(`Upstash ${r.status}`);
  return (await r.json()).result;
}

const file = (year) => path.join(process.cwd(), '.data', `pool-${year}.json`);
async function readFile(year) {
  try {
    return JSON.parse(await fs.readFile(file(year), 'utf8'));
  } catch {
    return {};
  }
}
async function writeFile(year, obj) {
  await fs.mkdir(path.dirname(file(year)), { recursive: true });
  await fs.writeFile(file(year), JSON.stringify(obj));
}

export const storeEnabled = () => !!(URL_ && TOKEN) || process.env.NODE_ENV !== 'production';

let cache = { year: 0, at: 0, members: [] };

/** All members of the year's pool: [{ login, name, avatarUrl, contributions, f, joinedAt }]. */
export async function getPool(year) {
  if (cache.year === year && Date.now() - cache.at < 5 * 60 * 1000) return cache.members;
  let members = [];
  try {
    if (URL_ && TOKEN) {
      const flat = (await redis(['HGETALL', key(year)])) || [];
      for (let i = 1; i < flat.length; i += 2) members.push(JSON.parse(flat[i]));
    } else if (storeEnabled()) {
      members = Object.values(await readFile(year));
    }
  } catch (e) {
    console.error('pool read failed', e.message);
    return cache.members;
  }
  cache = { year, at: Date.now(), members };
  return members;
}

export async function addMember(year, entry) {
  const id = entry.login.toLowerCase();
  if (URL_ && TOKEN) await redis(['HSET', key(year), id, JSON.stringify(entry)]);
  else {
    const all = await readFile(year);
    all[id] = entry;
    await writeFile(year, all);
  }
  cache.at = 0;
}

export async function removeMember(year, login) {
  const id = login.toLowerCase();
  if (URL_ && TOKEN) await redis(['HDEL', key(year), id]);
  else {
    const all = await readFile(year);
    delete all[id];
    await writeFile(year, all);
  }
  cache.at = 0;
}

export async function isMember(year, login) {
  const pool = await getPool(year);
  return pool.some((m) => m.login.toLowerCase() === login.toLowerCase());
}

// ---- Generic key/value (battle invites) ----
const kvFile = () => path.join(process.cwd(), '.data', 'kv.json');

export async function kvGet(k) {
  if (URL_ && TOKEN) {
    const v = await redis(['GET', k]);
    return v ? JSON.parse(v) : null;
  }
  try {
    const all = JSON.parse(await fs.readFile(kvFile(), 'utf8'));
    const e = all[k];
    if (!e || (e.exp && e.exp < Date.now())) return null;
    return e.v;
  } catch {
    return null;
  }
}

export async function kvSet(k, v, ttlSeconds) {
  if (URL_ && TOKEN) return redis(['SET', k, JSON.stringify(v), 'EX', String(ttlSeconds)]);
  let all = {};
  try {
    all = JSON.parse(await fs.readFile(kvFile(), 'utf8'));
  } catch {
    /* new file */
  }
  all[k] = { v, exp: Date.now() + ttlSeconds * 1000 };
  await fs.mkdir(path.dirname(kvFile()), { recursive: true });
  await fs.writeFile(kvFile(), JSON.stringify(all));
}

export async function kvDel(k) {
  if (URL_ && TOKEN) return redis(['DEL', k]);
  try {
    const all = JSON.parse(await fs.readFile(kvFile(), 'utf8'));
    delete all[k];
    await fs.writeFile(kvFile(), JSON.stringify(all));
  } catch {
    /* nothing to delete */
  }
}
