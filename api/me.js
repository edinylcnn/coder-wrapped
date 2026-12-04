import { sendJson } from '../lib/http.js';
import { getSession } from '../lib/session.js';

export default function handler(req, res) {
  const s = getSession(req);
  sendJson(
    res,
    200,
    {
      login: s?.login || null,
      avatarUrl: s?.avatarUrl || null,
      oauthEnabled: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.SESSION_SECRET),
      // Private repos can only be connected through a read-only GitHub App.
      privateConnect: process.env.GITHUB_APP === '1' && !!(process.env.GITHUB_CLIENT_ID && process.env.SESSION_SECRET),
    },
    { 'Cache-Control': 'no-store' }
  );
}
