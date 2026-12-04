import { getUrl, sendJson } from '../lib/http.js';
import { getSession } from '../lib/session.js';
import { getWrapped, LOGIN_RE } from '../lib/wrapped.js';
import { GitHubError } from '../lib/github.js';

export default async function handler(req, res) {
  const url = getUrl(req);
  const login = (url.searchParams.get('user') || '').trim().replace(/^@/, '');
  const thisYear = new Date().getUTCFullYear();
  const year = Number(url.searchParams.get('year') || thisYear);

  if (!LOGIN_RE.test(login)) return sendJson(res, 400, { error: 'invalid_user' });
  if (!Number.isInteger(year) || year < 2008 || year > thisYear) return sendJson(res, 400, { error: 'invalid_year' });

  // Private data only when the signed-in user asks for their own Wrapped AND says so
  // with ?self=1. Requests without it are identical for everyone, so a CDN may cache them.
  const session = getSession(req);
  const self = url.searchParams.get('self') === '1' && session && session.login.toLowerCase() === login.toLowerCase();
  const token = self ? session.token : process.env.GITHUB_TOKEN || session?.token;
  if (!token) return sendJson(res, 503, { error: 'no_token' });
  const cacheHeader = self ? 'private, no-store' : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

  try {
    const data = await getWrapped(token, login, year, !!self);
    return sendJson(res, 200, data, { 'Cache-Control': cacheHeader, Vary: 'Accept-Encoding' });
  } catch (e) {
    const status = e instanceof GitHubError ? e.status : 500;
    const error = status === 404 ? 'not_found' : status === 429 || status === 403 ? 'rate_limited' : 'github_error';
    if (status >= 500) console.error(e);
    return sendJson(res, status, { error, message: e.message }, { 'Cache-Control': 'no-store' });
  }
}
