// Shareable 1080x1920 poster, drawn on a canvas (no dependencies).
// Layout: real contribution calendar + hero number on top, identity and lists in
// the middle, the club as a band at the bottom. Three colours: club bg, fg, accent.

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function rr(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

// Shrinks the font down to `min` before truncating with an ellipsis.
function fitFont(ctx, text, maxW, weight, size, min, fam) {
  let s = size;
  for (; s > min; s -= 2) {
    ctx.font = `${weight} ${s}px "${fam}", system-ui, sans-serif`;
    if (ctx.measureText(text).width <= maxW) return text;
  }
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
  return `${t}…`;
}

// Instagram draws the poster's avatar, name and progress bar over roughly the top
// 230px of a 1920px story, so headers start below that band.
const HEAD_Y = 250;

// One footer line with a left and a right part. Shrinks the font until both fit
// side by side; if even the minimum size is too wide, the right part is dropped.
function footerLine(ctx, left, right, y, x0, x1, color, { size = 28, min = 18, weight = 700, alpha = 1 } = {}) {
  const font = (s) => `${weight} ${s}px "JetBrains Mono", system-ui, monospace`;
  const gap = 36;
  let s = size;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  for (; s >= min; s -= 1) {
    ctx.font = font(s);
    const lw = ctx.measureText(left).width;
    const rw = right ? ctx.measureText(right).width : 0;
    if (lw + (right ? gap + rw : 0) <= x1 - x0) break;
  }
  if (s < min) {
    s = min;
    right = '';
  }
  ctx.font = font(s);
  ctx.textAlign = 'left';
  ctx.fillText(fitFont(ctx, left, x1 - x0, weight, s, min, 'JetBrains Mono'), x0, y);
  ctx.font = font(s);
  if (right) {
    ctx.textAlign = 'right';
    ctx.fillText(right, x1, y);
  }
  ctx.restore();
}

export function drawCalendar(ctx, d, x, y, w, color, emptyAlpha = 0.12) {
  const cal = d.calendar;
  const start = new Date(`${d.calendarStart}T12:00:00`);
  const offset = (start.getDay() + 6) % 7; // Monday-first rows
  const weeks = Math.ceil((cal.length + offset) / 7);
  const cols = Math.max(weeks, 53);
  const step = w / cols;
  const size = step * 0.8;
  const max = Math.max(1, ...cal);
  for (let i = 0; i < cols * 7; i++) {
    const di = i - offset;
    const col = Math.floor(i / 7);
    const row = i % 7;
    const v = di >= 0 && di < cal.length ? cal[di] : -1;
    if (v < 0 && di >= 0) continue; // future days stay empty
    const a = v <= 0 ? emptyAlpha : 0.3 + 0.7 * Math.min(1, v / (max * 0.6));
    ctx.globalAlpha = a;
    rr(ctx, x + col * step, y + row * step, size, size, size * 0.22, color);
  }
  ctx.globalAlpha = 1;
  return step * 7;
}

export async function renderCard(d, { t, fmtNum, theme, icon }) {
  await document.fonts.ready;
  const W = 1080;
  const H = 1920;
  const M = 80;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const F = (w, s, fam = 'Bricolage Grotesque') => `${w} ${s}px "${fam}", system-ui, sans-serif`;
  const fg = theme.fg;

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  // Kicker
  ctx.fillStyle = fg;
  ctx.font = F(700, 30, 'JetBrains Mono');
  ctx.fillText(`CODER WRAPPED ${d.year}`, M, HEAD_Y);
  ctx.textAlign = 'right';
  ctx.fillText(`@${d.user.login}`, W - M, HEAD_Y);
  ctx.textAlign = 'left';

  // Real calendar
  const calY = HEAD_Y + 50;
  const calH = drawCalendar(ctx, d, M, calY, W - 2 * M, fg);

  // Hero number
  const num = fmtNum(d.totals.contributions);
  const size = Math.min(300, 1500 / Math.max(3, num.length));
  ctx.font = F(800, size);
  ctx.fillStyle = fg;
  ctx.fillText(num, M - 8, calY + calH + 40 + size * 0.78);
  ctx.font = F(600, 48);
  ctx.fillText(t('totalPost'), M, calY + calH + 40 + size * 0.78 + 70);

  // Identity row
  const iy = 980;
  const img = await loadImage(d.user.avatarUrl);
  ctx.save();
  ctx.beginPath();
  ctx.arc(M + 60, iy + 60, 60, 0, Math.PI * 2);
  ctx.fillStyle = fg;
  ctx.fill();
  if (img) {
    ctx.clip();
    ctx.drawImage(img, M, iy, 120, 120);
  }
  ctx.restore();
  ctx.fillStyle = fg;
  ctx.fillText(fitFont(ctx, d.user.name || d.user.login, W - 2 * M - 160, 800, 64, 40, 'Bricolage Grotesque'), M + 150, iy + 72);
  ctx.font = F(500, 30, 'JetBrains Mono');
  ctx.globalAlpha = 0.7;
  ctx.fillText(`${fmtNum(d.days.longestStreak.length)} ${t('days')} ${t('longestStreak').toLowerCase()}${d.codeAge ? ` · ${t('codeAge').toLowerCase()} ${d.codeAge.age}` : ''}`, M + 150, iy + 116);
  ctx.globalAlpha = 1;

  // Lists
  const ly = 1190;
  const colW = (W - 2 * M - 40) / 2;
  [
    [t('topLangs'), d.languages.slice(0, 3).map((l) => l.name)],
    [t('topRepos'), d.repos.slice(0, 3).map((r) => r.name)],
  ].forEach(([title, items], ci) => {
    const cx = M + ci * (colW + 40);
    ctx.fillStyle = fg;
    ctx.font = F(700, 26, 'JetBrains Mono');
    ctx.globalAlpha = 0.65;
    ctx.fillText(title.toUpperCase(), cx, ly);
    ctx.globalAlpha = 1;
    (items.length ? items : ['—']).forEach((it, i) => {
      const yy = ly + 64 + i * 58;
      ctx.font = F(700, 30, 'JetBrains Mono');
      ctx.globalAlpha = 0.5;
      ctx.fillText(String(i + 1), cx, yy);
      ctx.globalAlpha = 1;
      ctx.fillText(fitFont(ctx, it, colW - 50, 800, 42, 30, 'Bricolage Grotesque'), cx + 42, yy);
    });
  });

  // 12-month strip
  const months = d.days.months;
  const mMax = Math.max(1, ...months);
  const sw = (W - 2 * M) / 12;
  months.forEach((v, i) => {
    const bh = Math.max(8, (v / mMax) * 110);
    rr(ctx, M + i * sw + 6, 1560 - bh, sw - 12, bh, 10, v === mMax ? theme.accent : fg);
  });

  // Club band
  const by = 1600;
  rr(ctx, 0, by, W, 220, 0, fg);
  if (icon) {
    ctx.save();
    ctx.translate(M, by + 50);
    ctx.scale(1.2, 1.2);
    ctx.fillStyle = theme.bg;
    ctx.fill(new Path2D(icon), 'evenodd');
    ctx.restore();
  }
  ctx.fillStyle = theme.bg;
  ctx.font = F(700, 28, 'JetBrains Mono');
  ctx.fillText(t('roleLabel', d.club.key, d.club.role).toLocaleUpperCase(t('locale')), M + 150, by + 82);
  ctx.fillText(fitFont(ctx, t('clubs')[d.club.key][0], W - 2 * M - 150, 800, 72, 44, 'Bricolage Grotesque'), M + 150, by + 156);

  // Footer
  footerLine(ctx, `${location.host}/u/${d.user.login}`, t('seeYours'), H - 44, M, W - M, fg);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Share card templates (Spotify-style choices at the end)             */
/* ------------------------------------------------------------------ */
const W = 1080;
const H = 1920;
const M = 90;
const F = (w, s, fam = 'Bricolage Grotesque') => `${w} ${s}px "${fam}", system-ui, sans-serif`;
const PAL = {
  ink: '#0b0b0f', cream: '#f3eee3', lime: '#c8f135', pink: '#ff4fa3', blue: '#2f5bff', orange: '#ff6a1f',
  violet: '#7a3cff', mint: '#2de2b0', yellow: '#ffd23f', night: '#140a3a',
};

function base(bg) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  return { c, g };
}

function text(g, str, x, y, size, color, { weight = 800, fam, align = 'left', alpha = 1, max } = {}) {
  g.save();
  g.globalAlpha = alpha;
  g.font = F(weight, size, fam);
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(str, x, y, max);
  g.restore();
}

function cell(g, x, y, s, color, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  rr(g, x, y, s, s, s * 0.22, color);
  g.restore();
}

// Header + footer shared by every template.
function frame(g, d, fg, accent) {
  text(g, `CODER WRAPPED ${d.year}`, M, HEAD_Y, 32, fg, { fam: 'JetBrains Mono', weight: 700 });
  text(g, `@${d.user.login}`, W - M, HEAD_Y, 32, fg, { fam: 'JetBrains Mono', weight: 700, align: 'right', alpha: 0.75 });
  [accent, fg, accent, fg].forEach((col, i) => cell(g, M + i * 48, H - 150, 34, col, i % 2 ? 0.35 : 1));
  // Link sits right of the four cells; long logins shrink instead of running into them.
  const url = `${location.host}/u/${d.user.login}`;
  g.save();
  g.textAlign = 'right';
  g.fillStyle = fg;
  g.globalAlpha = 0.8;
  g.fillText(fitFont(g, url, W - 2 * M - 4 * 48 - 30, 500, 30, 18, 'JetBrains Mono'), W - M, H - 120);
  g.restore();
}

function bigNumber(g, str, x, y, color, max = 420) {
  const size = Math.min(max, 1600 / Math.max(2, str.length));
  text(g, str, x - 10, y, size, color);
  return size;
}

function starburst(g, cx, cy, R, color, points = 12) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? R * 0.72 : R;
    const a = (Math.PI * i) / points;
    g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

const TEMPLATES = {
  // 1. The poster (existing renderCard).
  poster: { ok: () => true, draw: (d, o) => renderCard(d, o) },

  // 2. The numbers.
  numbers: {
    ok: (d) => d.totals.contributions > 0,
    draw: async (d, { t, fmtNum }) => {
      const { c, g } = base(PAL.lime);
      frame(g, d, PAL.ink, PAL.violet);
      text(g, t('totalPre', d.year), M, 500, 56, PAL.ink, { weight: 600 });
      const num = fmtNum(d.totals.contributions);
      const size = Math.min(400, 1600 / Math.max(2, num.length));
      const baseline = 520 + size * 0.82;
      text(g, num, M - 10, baseline, size, PAL.ink);
      text(g, t('totalPost'), M, baseline + 90, 56, PAL.ink, { weight: 600 });
      const rows = [
        [t('vsRows').commits, fmtNum(d.totals.commits)],
        [t('vsRows').prs, fmtNum(d.totals.prs)],
        [t('vsRows').active, fmtNum(d.days.active)],
        [t('longestStreak'), `${fmtNum(d.days.longestStreak.length)} ${t('days')}`],
      ];
      rows.forEach(([l, v], i) => {
        const y = 1160 + i * 140;
        rr(g, M, y, W - 2 * M, 120, 28, 'rgba(11,11,15,.08)');
        text(g, l.toUpperCase(), M + 36, y + 74, 30, PAL.ink, { fam: 'JetBrains Mono', weight: 700, alpha: 0.7 });
        text(g, v, W - M - 36, y + 82, 64, PAL.ink, { align: 'right' });
      });
      return c;
    },
  },

  // 3. Top languages.
  languages: {
    ok: (d) => d.languages.length > 0,
    draw: async (d, { t }) => {
      const { c, g } = base(PAL.cream);
      frame(g, d, PAL.ink, PAL.blue);
      text(g, t('langTitle'), M, 470, 104, PAL.ink, { max: W - 2 * M });
      const langs = d.languages.slice(0, 5);
      langs.forEach((l, i) => {
        const y = 620 + i * 215;
        text(g, `#${i + 1}`, M, y + 70, 40, PAL.ink, { fam: 'JetBrains Mono', weight: 700, alpha: 0.5 });
        text(g, l.name, M + 110, y + 76, i === 0 ? 92 : 68, PAL.ink, { max: 640 });
        text(g, `${Math.max(1, Math.round(l.share * 100))}%`, W - M, y + 76, 52, PAL.ink, { fam: 'JetBrains Mono', weight: 700, align: 'right' });
        rr(g, M + 110, y + 110, W - 2 * M - 110, 46, 23, 'rgba(11,11,15,.08)');
        rr(g, M + 110, y + 110, Math.max(40, (W - 2 * M - 110) * (l.share / langs[0].share)), 46, 23, l.color || PAL.blue);
      });
      return c;
    },
  },

  // 4. The club.
  club: {
    ok: () => true,
    draw: async (d, { t, theme, icon }) => {
      const { c, g } = base(theme.bg);
      frame(g, d, theme.fg, theme.accent);
      starburst(g, W / 2, 790, 330, theme.fg);
      if (icon) {
        g.save();
        g.translate(W / 2 - 160, 790 - 160);
        g.scale(3.2, 3.2);
        g.fillStyle = theme.bg;
        g.fill(new Path2D(icon), 'evenodd');
        g.restore();
      }
      const role = t('roleLabel', d.club.key, d.club.role).toLocaleUpperCase(t('locale'));
      g.font = F(700, 40, 'JetBrains Mono');
      const rw = g.measureText(role).width + 70;
      rr(g, W / 2 - rw / 2, 1180, rw, 84, 42, theme.fg);
      text(g, role, W / 2, 1236, 40, theme.bg, { fam: 'JetBrains Mono', weight: 700, align: 'center' });
      const name = t('clubs')[d.club.key][0];
      g.font = F(800, 120);
      const size = Math.min(130, 120 * ((W - 2 * M) / Math.max(1, g.measureText(name).width)));
      text(g, name, W / 2, 1410, size, theme.fg, { align: 'center' });
      const ev = d.club.evidence;
      if (ev) text(g, t('evidence')[ev.kind](ev.value), W / 2, 1515, 46, theme.fg, { weight: 600, align: 'center', max: W - 2 * M });
      return c;
    },
  },

  // 5. Your hour (24h clock).
  hour: {
    ok: (d) => d.hours?.sample >= 10 && d.hours.reliable !== false,
    draw: async (d, { t }) => {
      const { c, g } = base(PAL.night);
      frame(g, d, PAL.cream, PAL.pink);
      const counts = d.hours.counts;
      const max = Math.max(1, ...counts);
      const cx = W / 2;
      const cy = 850;
      const r0 = 150;
      const R = 420;
      g.lineCap = 'round';
      for (let i = 0; i < 24; i++) {
        const a = ((i / 24) * 360 - 90) * (Math.PI / 180);
        const len = counts[i] ? r0 + 30 + (counts[i] / max) * (R - r0 - 30) : r0 + 12;
        g.strokeStyle = i === d.hours.peakHour ? PAL.pink : PAL.cream;
        g.globalAlpha = i === d.hours.peakHour ? 1 : 0.85;
        g.lineWidth = i === d.hours.peakHour ? 40 : 28;
        g.beginPath();
        g.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
        g.lineTo(cx + len * Math.cos(a), cy + len * Math.sin(a));
        g.stroke();
      }
      g.globalAlpha = 1;
      const h = d.hours.peakHour;
      text(g, `${String(h).padStart(2, '0')}:00`, cx, cy + 34, 96, PAL.cream, { align: 'center' });
      text(g, t('clockTitle').toUpperCase(), M, 1430, 36, PAL.pink, { fam: 'JetBrains Mono', weight: 700 });
      const persona = t('hourQuip', h);
      g.font = F(700, 60);
      const words = persona.split(' ');
      let line = '';
      let y = 1515;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (g.measureText(test).width > W - 2 * M && line) {
          text(g, line, M, y, 60, PAL.cream, { weight: 700 });
          line = w;
          y += 74;
        } else line = test;
      }
      if (line) text(g, line, M, y, 60, PAL.cream, { weight: 700 });
      return c;
    },
  },

  // 6. The whole year, every day a cell.
  year: {
    ok: (d) => d.totals.contributions > 0,
    draw: async (d, { t, fmtNum }) => {
      const { c, g } = base(PAL.ink);
      frame(g, d, PAL.cream, PAL.lime);
      // 12 mini months in a 3x4 grid, like the Code Archive slide.
      const cal = d.calendar;
      const start = new Date(`${d.calendarStart}T12:00:00`);
      const max = Math.max(1, ...cal);
      const months = Array.from({ length: 12 }, () => []);
      for (let i = 0; i < cal.length; i++) {
        const dt = new Date(start);
        dt.setDate(start.getDate() + i);
        months[dt.getMonth()].push(cal[i]);
      }
      const colW = (W - 2 * M - 2 * 40) / 3;
      const s = (colW / 7) * 0.86;
      months.forEach((days, m) => {
        const ox = M + (m % 3) * (colW + 40);
        const oy = 360 + Math.floor(m / 3) * (s * 6 + 56);
        text(g, t('months')[m].slice(0, 3).toUpperCase(), ox, oy - 14, 26, PAL.cream, { fam: 'JetBrains Mono', weight: 700, alpha: 0.7 });
        const pad = (new Date(d.year, m, 1).getDay() + 6) % 7;
        const total = new Date(d.year, m + 1, 0).getDate();
        for (let k = 0; k < total; k++) {
          const i = k + pad;
          const v = days[k];
          const a = v === undefined ? 0.06 : v === 0 ? 0.12 : 0.3 + 0.7 * Math.min(1, v / (max * 0.6));
          cell(g, ox + (i % 7) * s, oy + Math.floor(i / 7) * s, s * 0.82, PAL.lime, a);
        }
      });
      const y = 360 + 4 * (s * 6 + 56);
      const size = bigNumber(g, fmtNum(d.totals.contributions), M, y + 190, PAL.cream, 230);
      text(g, `${t('totalPost')} · ${fmtNum(d.days.active)} ${t('vsRows').active.toLowerCase()}`, M, y + 190 + size * 0.1 + 60, 44, PAL.lime, { weight: 600, max: W - 2 * M });
      return c;
    },
  },

  // 7. Code age.
  codeage: {
    ok: (d) => !!d.codeAge,
    draw: async (d, { t }) => {
      const { c, g } = base(PAL.pink);
      frame(g, d, PAL.ink, PAL.cream);
      text(g, String(d.codeAge.year), -40, 760, 520, PAL.ink, { alpha: 0.16 });
      text(g, t('codeAgeTitle').toUpperCase(), M, 980, 40, PAL.ink, { fam: 'JetBrains Mono', weight: 700 });
      bigNumber(g, String(d.codeAge.age), M, 1440, PAL.ink, 520);
      const era = t('eras').find(([lim]) => d.codeAge.year < lim)[1];
      text(g, t('codeAgeSub', d.codeAge.year), M, 1560, 54, PAL.ink, { weight: 700, max: W - 2 * M });
      text(g, era, M, 1640, 40, PAL.ink, { weight: 500, max: W - 2 * M, alpha: 0.8 });
      return c;
    },
  },
};

/** Templates available for this Wrapped, in display order. */
export function shareTemplates(d) {
  return Object.keys(TEMPLATES).filter((k) => TEMPLATES[k].ok(d));
}

/** Renders a template to a canvas. Waits for fonts so canvas text matches the page. */
export async function renderTemplate(name, d, opts) {
  await document.fonts.ready;
  return TEMPLATES[name].draw(d, opts);
}
