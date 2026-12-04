// /u/:login → an HTML shell with per-user link-preview tags, then redirects to the story.
import { baseUrl, getUrl } from '../lib/http.js';
import { getWrapped, LOGIN_RE } from '../lib/wrapped.js';
import { getBattle, CODE_RE } from '../lib/battle.js';

const CLUB_NAMES = {
  night: 'Night Owls Club', dawn: 'Dawn Club', weekend: 'Weekend Warriors', review: 'Code Review Council',
  polyglot: 'Polyglot Club', marathon: 'Marathon Club', explorer: 'Explorers Club',
  sprinter: 'Sprinters Club', builder: 'Builders Club', bughunter: 'Bug Hunters', office: 'Office Hours Club',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default async function handler(req, res) {
  const url = getUrl(req);
  const login = (url.searchParams.get('u') || '').replace(/^@/, '');
  const home = baseUrl(req);
  const year = new Date().getUTCFullYear();
  let title = `GitHub Wrapped ${year}`;
  let desc = 'Your year in code, as a story. See yours.';
  let target = `${home}/`;
  const battle = url.searchParams.get('b') || '';
  if (CODE_RE.test(battle)) {
    // Battle invite links: only the inviter is named until the invitee accepts.
    target = `${home}/?b=${battle}`;
    try {
      const b = await getBattle(battle);
      if (b?.status === 'accepted') {
        title = `@${b.from} vs @${b.to}: GitHub Wrapped ${b.year} battle`;
        desc = 'Both agreed to go head to head. See who won, then battle your friends.';
      } else if (b) {
        title = `@${b.from} challenged you to a GitHub Wrapped battle`;
        desc = 'Sign in with GitHub to accept. Nothing about you is shown until you do.';
      }
    } catch {
      /* generic tags */
    }
  } else if (LOGIN_RE.test(login)) {
    target = `${home}/?u=${encodeURIComponent(login)}&ref=share`;
    const token = process.env.GITHUB_TOKEN;
    if (token) {
      try {
        const d = await getWrapped(token, login, year, false);
        const fw = (d.user.name || '').split(' ')[0];
        const name = fw.length > 3 ? fw : d.user.name || d.user.login;
        title = `${name}'s ${year} GitHub Wrapped: ${CLUB_NAMES[d.club.key] || 'Wrapped'}`;
        const bits = [`${d.totals.contributions.toLocaleString('en-US')} contributions`];
        if (d.days.longestStreak.length > 1) bits.push(`${d.days.longestStreak.length}-day streak`);
        if (d.languages[0]) bits.push(`mostly ${d.languages[0].name}`);
        desc = `${bits.join(' · ')}. See yours.`;
      } catch {
        /* fall back to generic tags */
      }
    }
  }
  const image = `${home}/og.png`;
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.end(`<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(battle ? `${home}/b/${battle}` : `${home}/u/${login}`)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body style="background:#0b0b0f;color:#f3eee3;font-family:system-ui">
<p><a style="color:#c8f135" href="${esc(target)}">${esc(title)}</a></p>
<script>location.replace(${JSON.stringify(target)})</script>
</body></html>`);
}
