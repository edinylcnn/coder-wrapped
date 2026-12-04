import { cookie, isSecure, redirect } from '../../lib/http.js';
import { SESSION_COOKIE } from '../../lib/session.js';

export default function handler(req, res) {
  res.setHeader('Set-Cookie', cookie(SESSION_COOKIE, '', { maxAge: 0, secure: isSecure(req) }));
  redirect(res, '/');
}
