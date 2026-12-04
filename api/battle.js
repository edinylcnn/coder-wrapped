// POST            → create an invite (signed in)        → { code }
// GET  ?code=     → invite / result                      → { status, from, to?, result? }
// POST ?code=&accept=1 → accept (signed in, not the inviter)
// DELETE ?code=   → either participant cancels
import { getUrl, sendJson } from '../lib/http.js';
import { getSession } from '../lib/session.js';
import { storeEnabled } from '../lib/store.js';
import { createBattle, getBattle, acceptBattle, deleteBattle, battleResult, CODE_RE } from '../lib/battle.js';
import { getWrapped } from '../lib/wrapped.js';

const noStore = { 'Cache-Control': 'no-store' };
const same = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();

export default async function handler(req, res) {
  if (!storeEnabled()) return sendJson(res, 503, { error: 'battle_disabled' }, noStore);
  const url = getUrl(req);
  const code = url.searchParams.get('code') || '';
  const session = getSession(req);
  const token = process.env.GITHUB_TOKEN || session?.token;

  try {
    if (req.method === 'POST' && !code) {
      if (!session) return sendJson(res, 401, { error: 'sign_in_required' }, noStore);
      const c = await createBattle(session.login, Number(url.searchParams.get('year') || new Date().getUTCFullYear()));
      return sendJson(res, 200, { code: c }, noStore);
    }

    if (!CODE_RE.test(code)) return sendJson(res, 400, { error: 'invalid_code' }, noStore);
    const b = await getBattle(code);
    if (!b) return sendJson(res, 404, { error: 'not_found' }, noStore);

    if (req.method === 'GET') {
      // The inviter agreed by creating the invite, so their avatar can be shown.
      const from = await getWrapped(token, b.from, b.year, false);
      const out = {
        status: b.status,
        from: { login: from.user.login, name: from.user.name || from.user.login, avatarUrl: from.user.avatarUrl },
        isInviter: same(session?.login, b.from),
        isInvitee: same(session?.login, b.to),
      };
      if (b.status === 'accepted') out.result = await battleResult(b, token);
      return sendJson(res, 200, out, noStore);
    }

    if (req.method === 'POST' && url.searchParams.get('accept') === '1') {
      if (!session) return sendJson(res, 401, { error: 'sign_in_required' }, noStore);
      if (same(session.login, b.from)) return sendJson(res, 400, { error: 'own_invite' }, noStore);
      if (b.status === 'accepted' && !same(session.login, b.to)) return sendJson(res, 409, { error: 'already_accepted' }, noStore);
      const next = b.status === 'accepted' ? b : await acceptBattle(b, session.login);
      return sendJson(res, 200, { status: next.status, result: await battleResult(next, token) }, noStore);
    }

    if (req.method === 'DELETE') {
      if (!session || !(same(session.login, b.from) || same(session.login, b.to))) {
        return sendJson(res, 403, { error: 'forbidden' }, noStore);
      }
      await deleteBattle(code);
      return sendJson(res, 200, { deleted: true }, noStore);
    }
    return sendJson(res, 405, { error: 'method_not_allowed' }, noStore);
  } catch (e) {
    console.error(e);
    return sendJson(res, 500, { error: 'github_error' }, noStore);
  }
}
