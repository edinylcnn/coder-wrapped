import { baseUrl, cookie, getUrl, isSecure, parseCookies, redirect } from '../../lib/http.js';
import { rest } from '../../lib/github.js';
import { seal, SESSION_COOKIE } from '../../lib/session.js';

export default async function handler(req, res) {
  const url = getUrl(req);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const secure = isSecure(req);
  const home = baseUrl(req);

  if (!code || !state || parseCookies(req).gw_state !== state) return redirect(res, `${home}/?auth=failed`);

  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${home}/api/auth/callback`,
      }),
    });
    const tok = await r.json();
    if (!tok.access_token) throw new Error(tok.error || 'no token');
    const me = await rest(tok.access_token, '/user');
    const session = seal({ token: tok.access_token, login: me.login, avatarUrl: me.avatar_url });
    const cookies = parseCookies(req);
    const ret = cookies.gw_return || '';

    // GitHub App tokens only reach repos where the app is installed. If the user asked
    // to connect private repos and has no installation yet, send them to pick repos.
    // GitHub returns `state` after installing, so the same CSRF check applies on return.
    const slug = process.env.GITHUB_APP_SLUG;
    if (process.env.GITHUB_APP === '1' && cookies.gw_private === '1' && slug && !url.searchParams.get('installation_id')) {
      const inst = await rest(tok.access_token, '/user/installations').catch(() => ({ total_count: 0 }));
      if (!inst.total_count) {
        res.setHeader('Set-Cookie', cookie('gw_state', state, { maxAge: 600, secure }));
        return redirect(res, `https://github.com/apps/${encodeURIComponent(slug)}/installations/new?state=${encodeURIComponent(state)}`);
      }
    }
    res.setHeader('Set-Cookie', [
      // GitHub App user tokens expire after 8 hours; the session never outlives the token.
      cookie(SESSION_COOKIE, session, { maxAge: process.env.GITHUB_APP === '1' ? 60 * 60 * 8 : 60 * 60 * 24 * 30, secure }),
      cookie('gw_state', '', { maxAge: 0, secure }),
      cookie('gw_return', '', { maxAge: 0, secure }),
      cookie('gw_private', '', { maxAge: 0, secure }),
    ]);
    const safe = /^\/(?!\/)[\w\-./?=&%]*$/.test(ret) ? ret : `/?u=${encodeURIComponent(me.login)}`;
    redirect(res, `${home}${safe}`);
  } catch (e) {
    console.error('OAuth callback failed:', e.message);
    redirect(res, `${home}/?auth=failed`);
  }
}
