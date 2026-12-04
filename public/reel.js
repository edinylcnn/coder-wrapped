// Renders a ~22 second 1080x1920 "showreel" of the Wrapped on a canvas and
// encodes it in the browser (WebCodecs via Mediabunny), with the same procedural
// soundtrack the story uses. No server, no ffmpeg.

import { BAR, BEAT, renderSoundtrack } from './sound.js';
import { drawCalendar } from './card.js';

const MEDIABUNNY = 'https://cdn.jsdelivr.net/npm/mediabunny@1.65.2/dist/bundles/mediabunny.min.mjs';
const W = 1080;
const H = 1920;
const FPS = 30;

// ---------- easing ----------
const clamp = (x) => Math.max(0, Math.min(1, x));
const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
const outBack = (x, s = 1.9) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outBounce = (x) => {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
const p = (t, start, dur) => clamp((t - start) / dur);

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const F = (w, s, fam = 'Bricolage Grotesque') => `${w} ${s}px "${fam}", system-ui, sans-serif`;

// Per-character masked slam, like the story's kinetic type.
function slam(ctx, text, x, y, size, t, { color, weight = 800, align = 'left', each = 0.03, dur = 0.55, spacing = -0.04 } = {}) {
  ctx.font = F(weight, size);
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width + size * spacing);
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y - size * 0.95, W, size * 1.2);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => {
    const k = outExpo(p(t, i * each, dur));
    ctx.fillText(c, cx, y + (1 - k) * size * 1.15);
    cx += widths[i];
  });
  ctx.restore();
  return total;
}

function text(ctx, str, x, y, size, { color, weight = 600, align = 'left', fam, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = F(weight, size, fam);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrapLines(ctx, str, maxW) {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function rr(ctx, x, y, w, h, r, color) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

// A contribution cell centred on (x, y).
function cell(ctx, x, y, s, color, scale = 1) {
  if (scale <= 0) return;
  const z = s * scale;
  rr(ctx, x - z / 2, y - z / 2, z, z, z * 0.22, color);
}

function grain(ctx, noise) {
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(noise, Math.random() * -200, Math.random() * -200, W + 200, H + 200);
  ctx.restore();
}

function makeNoise() {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 960;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// ---------- scenes ----------
// Everything important stays inside y 250..1480 (TikTok / Reels UI covers the rest).
function buildScenes(d, ctxs) {
  const { t, fmtNum, theme, colors: C, avatar, icon, shareHost } = ctxs;
  const fmt = (n) => fmtNum(Math.round(n));
  const scenes = [];
  const add = (bars, bg, fg, subj, draw) => scenes.push({ bars, bg, fg, subj, draw });

  // 1. Cover: this frame is the thumbnail, so it is complete at t=0.
  add(2, C.ink, C.cream, { x: 900, y: 300, s: 90, c: C.lime }, (ctx, s) => {
    text(ctx, `GITHUB WRAPPED ${d.year}`, 90, 300, 40, { color: C.lime, fam: 'JetBrains Mono', weight: 700 });
    drawCalendar(ctx, d, 90, 360, W - 180, C.lime, 0.1);
    const num = fmtNum(d.totals.contributions);
    const size = Math.min(380, 1700 / Math.max(3, num.length));
    const k = 1 + 0.03 * Math.sin(Math.PI * p(s, 0.4, 0.5));
    ctx.save();
    ctx.translate(80, 760 + size * 0.78);
    ctx.scale(k, k);
    text(ctx, num, 0, 0, size, { color: C.cream, weight: 800 });
    ctx.restore();
    text(ctx, t('totalPost'), 90, 760 + size * 0.78 + 80, 54, { color: C.cream, weight: 600 });
    if (avatar) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(150, 1330, 60, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, 90, 1270, 120, 120);
      ctx.restore();
    }
    text(ctx, d.user.name || d.user.login, 240, 1325, 58, { color: C.cream, weight: 800 });
    text(ctx, `@${d.user.login}`, 240, 1375, 34, { color: C.cream, fam: 'JetBrains Mono', alpha: 0.7 });
  });

  // 2. Streak.
  add(1, C.orange, C.ink, { x: 880, y: 330, s: 120, c: C.yellow }, (ctx, s) => {
    const ls = d.days.longestStreak.length;
    text(ctx, t('streakPre'), 90, 560, 64, { color: C.ink, weight: 600 });
    const k = outExpo(p(s, 0.05, 0.9));
    const num = fmt(ls * k);
    const size = Math.min(560, 1500 / Math.max(2, String(ls).length));
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 600, W, size * 0.9);
    ctx.clip();
    text(ctx, num, 70, 600 + size * 0.8 + (1 - outExpo(p(s, 0, 0.6))) * size, size, { color: C.ink, weight: 800 });
    ctx.restore();
    slam(ctx, t('days'), 90, 600 + size * 0.8 + 170, 150, s - 0.4, { color: C.ink });
    for (let i = 0; i < Math.min(10, Math.max(2, ls)); i++) cell(ctx, 130 + i * 92, 1420, 74, C.ink, outBack(p(s, 0.6 + i * 0.04, 0.35)));
  });

  // 3. Languages.
  if (d.languages.length) {
    add(2, C.cream, C.ink, { x: 900, y: 330, s: 100, c: d.languages[0].color || C.blue }, (ctx, s) => {
      slam(ctx, t('langTitle'), 90, 480, 104, s, { color: C.ink });
      const langs = d.languages.slice(0, 5);
      langs.forEach((l, i) => {
        const y = 620 + i * 170;
        const a = p(s, 0.3 + i * 0.1, 0.01);
        text(ctx, l.name, 90, y, i === 0 ? 84 : 60, { color: C.ink, weight: 800, alpha: a });
        const w = 760 * (l.share / langs[0].share) * inOut(p(s, 0.5 + i * 0.1, 0.8));
        rr(ctx, 90, y + 26, 760, 48, 24, 'rgba(11,11,15,.08)');
        if (w > 4) rr(ctx, 90, y + 26, w, 48, 24, l.color || C.blue);
        text(ctx, `${Math.max(1, Math.round(l.share * 100))}%`, 990, y + 66, 44, { color: C.ink, fam: 'JetBrains Mono', weight: 700, align: 'right', alpha: a });
      });
    });
  }

  // 4. Repo race frame.
  if (d.repos.length) {
    add(2, C.ink, C.cream, { x: 920, y: 300, s: 70, c: C.lime }, (ctx, s) => {
      text(ctx, t('raceTitle').toUpperCase(), 90, 330, 44, { color: C.lime, fam: 'JetBrains Mono', weight: 700 });
      const name = d.repos[0].name;
      const size = Math.min(220, 1800 / Math.max(6, name.length));
      slam(ctx, name, 90, 330 + size + 20, size, s - 0.1, { color: C.cream, each: 0.025 });
      const repos = d.repos.slice(0, 5);
      const max = Math.max(1, ...repos.map((r) => r.commits));
      const cols = [C.lime, C.pink, C.mint, C.yellow, C.orange];
      repos.forEach((r, i) => {
        const y = 720 + i * 150;
        const k = inOut(p(s, 0.5 + i * 0.08, 1.1));
        text(ctx, r.name, 90, y, 46, { color: C.cream, weight: 700, alpha: p(s, 0.4 + i * 0.08, 0.01) });
        rr(ctx, 90, y + 22, Math.max(12, 760 * (r.commits / max) * k), 50, 25, cols[i]);
        text(ctx, fmt(r.commits * k), 990, y + 64, 40, { color: C.cream, fam: 'JetBrains Mono', weight: 700, align: 'right' });
      });
    });
  }

  // 5. Code age.
  if (d.codeAge) {
    add(1, C.pink, C.ink, { x: 880, y: 330, s: 90, c: C.ink }, (ctx, s) => {
      text(ctx, t('codeAgeTitle').toUpperCase(), 90, 520, 44, { color: C.ink, fam: 'JetBrains Mono', weight: 700 });
      const size = 560;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 560, W, size * 0.9);
      ctx.clip();
      text(ctx, fmt(d.codeAge.age * outExpo(p(s, 0, 0.9))), 70, 560 + size * 0.8 + (1 - outExpo(p(s, 0, 0.6))) * size, size, { color: C.ink, weight: 800 });
      ctx.restore();
      ctx.font = F(600, 52);
      wrapLines(ctx, `${t('codeAgeLine', d.codeAge.age)} ${t('codeAgeSub', d.codeAge.year)}`, 900).forEach((line, i) => {
        text(ctx, line, 90, 1160 + i * 66, 52, { color: C.ink, weight: 600, alpha: p(s, 0.6 + i * 0.1, 0.01) });
      });
    });
  }

  // 6. Club reveal.
  const [clubName, clubDesc] = t('clubs')[d.club.key];
  const ev = d.club.evidence;
  add(2, theme.bg, theme.fg, { x: W / 2, y: 640, s: 0, c: theme.accent }, (ctx, s) => {
    const k = outBack(p(s, 0.15, 0.7), 1.4);
    ctx.save();
    ctx.translate(W / 2, 600);
    ctx.scale(k, k);
    ctx.rotate(s * 0.25);
    const R = 260;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? R * 0.72 : R;
      const a = (Math.PI * i) / 12;
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    ctx.fillStyle = theme.fg;
    ctx.fill();
    ctx.restore();
    if (icon && k > 0.05) {
      ctx.save();
      ctx.translate(W / 2 - 110 * k, 600 - 110 * k);
      ctx.scale(2.2 * k, 2.2 * k);
      ctx.fillStyle = theme.bg;
      ctx.fill(new Path2D(icon), 'evenodd');
      ctx.restore();
    }
    if (p(s, 0.8, 0.01)) {
      ctx.font = F(700, 40, 'JetBrains Mono');
      const role = t('roleLabel', d.club.key, d.club.role).toLocaleUpperCase(t('locale'));
      const rw = ctx.measureText(role).width + 60;
      rr(ctx, W / 2 - rw / 2, 920, rw, 74, 37, theme.fg);
      text(ctx, role, W / 2, 970, 40, { color: theme.bg, fam: 'JetBrains Mono', weight: 700, align: 'center' });
    }
    const size = Math.min(130, 1900 / Math.max(8, clubName.length));
    slam(ctx, clubName, W / 2, 1150, size, s - 1.0, { color: theme.fg, align: 'center' });
    if (ev) text(ctx, t('evidence')[ev.kind](ev.value), W / 2, 1260, 46, { color: theme.fg, weight: 700, align: 'center', alpha: p(s, 1.6, 0.3) });
    ctx.font = F(600, 40);
    wrapLines(ctx, clubDesc, 880).forEach((line, i) => {
      text(ctx, line, W / 2, 1350 + i * 54, 40, { color: theme.fg, align: 'center', alpha: p(s, 2 + i * 0.1, 0.3) * 0.85 });
    });
  });

  // 7. End card.
  add(1, C.ink, C.cream, { x: 900, y: 300, s: 90, c: C.lime }, (ctx, s) => {
    drawCalendar(ctx, d, 90, 360, W - 180, C.lime, 0.1);
    slam(ctx, 'Wrapped.', 90, 900, 200, s - 0.1, { color: C.cream });
    text(ctx, `${fmtNum(d.totals.contributions)} · ${d.days.longestStreak.length} ${t('days')} · ${t('clubs')[d.club.key][0]}`, 90, 1000, 40, {
      color: C.lime, fam: 'JetBrains Mono', weight: 500, alpha: p(s, 0.4, 0.3),
    });
    text(ctx, t('seeYours'), 90, 1300, 64, { color: C.cream, weight: 800, alpha: p(s, 0.6, 0.3) });
    text(ctx, shareHost, 90, 1380, 40, { color: C.lime, fam: 'JetBrains Mono', alpha: p(s, 0.7, 0.3) });
  });

  let at = 0;
  for (const sc of scenes) {
    sc.start = at;
    sc.len = sc.bars * BAR;
    at += sc.len;
  }
  return { scenes, total: at };
}

// Tile wipe between scenes, centred on a point.
function wipe(ctx, t, color, cx, cy) {
  const cols = 6;
  const s = W / cols;
  const rows = Math.ceil(H / s);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * s + s / 2;
      const y = r * s + s / 2;
      const dist = Math.hypot(x - cx, y - cy) / Math.hypot(W, H);
      // in: t from -0.3..0 ; out: 0..0.35
      const kin = inOut(clamp((t + 0.32 - dist * 0.3) / 0.2));
      const kout = 1 - inOut(clamp((t - dist * 0.3) / 0.25));
      const k = Math.min(kin, kout);
      cell(ctx, x, y, s * 1.04, color, k);
    }
  }
}

export async function renderReel(d, { t, fmtNum, theme, colors, icon, shareHost = location.host, onProgress = () => {} }) {
  if (!('VideoEncoder' in window)) throw new Error('WebCodecs not supported');
  const MB = await import(MEDIABUNNY);
  await document.fonts.ready;
  await Promise.all([
    document.fonts.load('800 100px "Bricolage Grotesque"'),
    document.fonts.load('600 100px "Bricolage Grotesque"'),
    document.fonts.load('700 40px "JetBrains Mono"'),
  ]).catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const avatar = await loadImage(d.user.avatarUrl);
  const noise = makeNoise();
  const { scenes, total } = buildScenes(d, { t, fmtNum, theme, colors, avatar, icon, shareHost });
  const cues = scenes.slice(1).map((s) => s.start - 0.25);

  const videoCodec = await MB.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: W, height: H });
  if (!videoCodec) throw new Error('No encodable video codec');
  const audioCodec = await MB.getFirstEncodableAudioCodec(['aac', 'opus']).catch(() => null);

  const output = new MB.Output({
    format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new MB.BufferTarget(),
  });
  const video = new MB.CanvasSource(canvas, { codec: videoCodec, bitrate: 5e6 });
  output.addVideoTrack(video, { frameRate: FPS });
  let audio = null;
  if (audioCodec) {
    audio = new MB.AudioBufferSource({ codec: audioCodec, bitrate: MB.QUALITY_HIGH });
    output.addAudioTrack(audio);
  }
  await output.start();

  let audioDone = Promise.resolve();
  if (audio) {
    const buf = await renderSoundtrack(total, cues);
    audioDone = audio.add(buf);
  }

  const frames = Math.ceil(total * FPS);
  for (let f = 0; f < frames; f++) {
    const time = f / FPS;
    const i = scenes.findIndex((s) => time >= s.start && time < s.start + s.len);
    const sc = scenes[i === -1 ? scenes.length - 1 : i];
    ctx.fillStyle = sc.bg;
    ctx.fillRect(0, 0, W, H);
    sc.draw(ctx, time - sc.start, sc.len);
    // The persistent square: holds its spot, then travels to the next scene's spot
    // during the last 1.5 beats and leads the tile wipe from there.
    const next = scenes[i + 1];
    let sx = sc.subj.x;
    let sy = sc.subj.y;
    let ss = sc.subj.s;
    let sCol = sc.subj.c;
    const travel = next ? p(time, next.start - BEAT * 1.5, BEAT * 1.5) : 0;
    if (travel > 0) {
      const e = inOut(travel);
      sx += (next.subj.x - sx) * e;
      sy += (next.subj.y - sy) * e - Math.sin(Math.PI * e) * 120;
      ss += (next.subj.s - ss) * e;
      if (e > 0.5) sCol = next.subj.c;
    }
    if (ss > 2) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(0.25 + time * 0.15);
      rr(ctx, -ss / 2, -ss / 2, ss, ss, ss * 0.22, sCol);
      ctx.restore();
    }
    if (next && time > next.start - 0.3) wipe(ctx, time - next.start, next.bg, next.subj.x || W / 2, next.subj.y || H / 2);
    if (i > 0 && time < sc.start + 0.4) wipe(ctx, time - sc.start, sc.bg, sc.subj.x || W / 2, sc.subj.y || H / 2);
    grain(ctx, noise);
    await video.add(time, 1 / FPS);
    if (f % 10 === 0) onProgress(f / frames);
  }
  await audioDone;
  await output.finalize();
  onProgress(1);
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
