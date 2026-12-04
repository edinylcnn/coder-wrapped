// Opt-in pool for the percentile and dev-twin slides.
// Only the signed-in user can add or remove themselves.
import { getUrl, sendJson } from '../lib/http.js';
import { getSession } from '../lib/session.js';
import { getWrapped } from '../lib/wrapped.js';
import { features } from '../lib/features.js';
import { addMember, removeMember, getPool, storeEnabled } from '../lib/store.js';

export default async function handler(req, res) {
  const year = Number(getUrl(req).searchParams.get('year') || new Date().getUTCFullYear());
  const session = getSession(req);
  const noStore = { 'Cache-Control': 'no-store' };
  if (!storeEnabled()) return sendJson(res, 503, { error: 'pool_disabled' }, noStore);

  if (req.method === 'GET') {
    const pool = await getPool(year);
    return sendJson(res, 200, {
      size: pool.length,
      member: session ? pool.some((m) => m.login.toLowerCase() === session.login.toLowerCase()) : false,
    }, noStore);
  }
  if (!session) return sendJson(res, 401, { error: 'sign_in_required' }, noStore);

  if (req.method === 'POST') {
    // Public numbers only: private work never leaves the person's own story.
    const d = await getWrapped(session.token, session.login, year, false);
    await addMember(year, {
      login: d.user.login,
      name: d.user.name || d.user.login,
      avatarUrl: d.user.avatarUrl,
      contributions: d.totals.contributions,
      f: features(d),
      joinedAt: new Date().toISOString(),
    });
    return sendJson(res, 200, { member: true }, noStore);
  }
  if (req.method === 'DELETE') {
    await removeMember(year, session.login);
    return sendJson(res, 200, { member: false }, noStore);
  }
  return sendJson(res, 405, { error: 'method_not_allowed' }, noStore);
}
