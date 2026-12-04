import crypto from 'node:crypto';
import { baseUrl, cookie, getUrl, isSecure, redirect, sendJson } from '../../lib/http.js';
import { sessionSecret } from '../../lib/session.js';

export default function handler(req, res) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId || !sessionSecret()) return sendJson(res, 503, { error: 'oauth_not_configured' });
  const state = crypto.randomBytes(16).toString('hex');
  // Never ask for write access. With a GitHub App (GITHUB_APP=1) no scope is sent: the
  // app's read-only permissions and the repos the user picks at install apply. With a
  // classic OAuth App we only ever ask for `read:user` (public profile), so private
  // repos stay out of reach by design.
  const isApp = process.env.GITHUB_APP === '1';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${baseUrl(req)}/api/auth/callback`,
    ...(isApp ? {} : { scope: 'read:user' }),
    state,
    allow_signup: 'true',
  });
  // Where to land after sign-in (same-site paths only, e.g. a battle invite).
  const ret = getUrl(req).searchParams.get('return') || '';
  const safeReturn = /^\/(?!\/)[\w\-./?=&%]*$/.test(ret) ? ret : '';
  // "Connect private repos": after authorizing, the callback also makes sure the app is
  // installed on at least one repo (that is where the user picks repos).
  const wantsPrivate = isApp && getUrl(req).searchParams.get('private') === '1';
  res.setHeader('Set-Cookie', [
    cookie('gw_state', state, { maxAge: 600, secure: isSecure(req) }),
    cookie('gw_private', wantsPrivate ? '1' : '', { maxAge: wantsPrivate ? 600 : 0, secure: isSecure(req) }),
    cookie('gw_return', safeReturn, { maxAge: safeReturn ? 600 : 0, secure: isSecure(req) }),
  ]);
  redirect(res, `https://github.com/login/oauth/authorize?${params}`);
}
