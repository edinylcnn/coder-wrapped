import { sendJson } from '../lib/http.js';
import { getSession, sessionSecret } from '../lib/session.js';

export default function handler(req, res) {
  const s = getSession(req);
  sendJson(
    res,
    200,
    {
      login: s?.login || null,
      avatarUrl: s?.avatarUrl || null,
      oauthEnabled: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && sessionSecret()),
      // Private repos can only be connected through a read-only GitHub App.
      privateConnect: process.env.GITHUB_APP === '1' && !!(process.env.GITHUB_CLIENT_ID && sessionSecret()),
    },
    { 'Cache-Control': 'no-store' }
  );
}
