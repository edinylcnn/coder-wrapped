// README badge: /api/badge?u=<login>  →  SVG card with club + key numbers.
import { getUrl } from '../lib/http.js';
import { getWrapped, LOGIN_RE } from '../lib/wrapped.js';

const CLUBS = {
  night: ['Night Owls Club', '#140a3a', '#c8f135'], dawn: ['Dawn Club', '#ff6a1f', '#0b0b0f'],
  weekend: ['Weekend Warriors', '#ff4fa3', '#0b0b0f'], review: ['Code Review Council', '#2de2b0', '#0b0b0f'],
  polyglot: ['Polyglot Club', '#ffd23f', '#0b0b0f'], marathon: ['Marathon Club', '#c8f135', '#0b0b0f'],
  explorer: ['Explorers Club', '#2f5bff', '#f3eee3'],
  sprinter: ['Sprinters Club', '#ff3b3b', '#0b0b0f'], builder: ['Builders Club', '#f3eee3', '#0b0b0f'],
  bughunter: ['Bug Hunters', '#10173a', '#2de2b0'], office: ['Office Hours Club', '#2f5bff', '#f3eee3'],
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default async function handler(req, res) {
  const url = getUrl(req);
  const login = (url.searchParams.get('u') || '').replace(/^@/, '');
  const year = new Date().getUTCFullYear();
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  if (!LOGIN_RE.test(login) || !process.env.GITHUB_TOKEN) {
    res.statusCode = 400;
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="40"><text x="10" y="25">GitHub Wrapped: bad request</text></svg>');
  }
  try {
    const d = await getWrapped(process.env.GITHUB_TOKEN, login, year, false);
    const [club, bg, fg] = CLUBS[d.club.key] || CLUBS.marathon;
    // Last 26 weeks of the calendar as a strip of cells.
    const cal = d.calendar.slice(-182);
    const max = Math.max(1, ...cal);
    let cells = '';
    cal.forEach((v, i) => {
      const col = Math.floor(i / 7);
      const row = i % 7;
      const o = v === 0 ? 0.12 : 0.3 + 0.7 * (v / max);
      cells += `<rect x="${300 + col * 6.6}" y="${60 + row * 6.6}" width="5.2" height="5.2" rx="1.2" fill="${fg}" opacity="${o.toFixed(2)}"/>`;
    });
    const stat = (x, n, l) => `<text x="${x}" y="150" font-size="26" font-weight="800" fill="${fg}">${esc(n)}</text><text x="${x}" y="170" font-size="11" fill="${fg}" opacity=".7">${esc(l)}</text>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="190" viewBox="0 0 480 190" font-family="'Segoe UI',Helvetica,Arial,sans-serif">
<rect width="480" height="190" rx="14" fill="${bg}"/>
<text x="24" y="34" font-size="11" font-weight="700" letter-spacing="1.5" fill="${fg}" opacity=".75">GITHUB WRAPPED ${year} · @${esc(d.user.login)}</text>
<text x="24" y="70" font-size="24" font-weight="800" fill="${fg}">${esc(club)}</text>
<text x="24" y="92" font-size="12" fill="${fg}" opacity=".8">${esc(d.languages.slice(0, 3).map((l) => l.name).join(' · ') || ' ')}</text>
${cells}
${stat(24, d.totals.contributions.toLocaleString('en-US'), 'contributions')}
${stat(170, `${d.days.longestStreak.length}d`, 'longest streak')}
${stat(300, d.codeAge ? String(d.codeAge.age) : '—', 'code age')}
</svg>`;
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400');
    res.end(svg);
  } catch {
    res.statusCode = 404;
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="40"><text x="10" y="25">GitHub Wrapped: user not found</text></svg>');
  }
}
