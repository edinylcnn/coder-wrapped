import { t, getLang, setLang, fmtNum, fmtDate } from './i18n.js';
import { renderCard, shareTemplates, renderTemplate } from './card.js';
import { gsap, animateIn, cameraDrift, react, heroSize } from './motion.js';
import { Music, BAR, BEAT } from './sound.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (x) => Math.round(x * 100);
const music = new Music();
// Instagram / Facebook / TikTok in-app browsers block downloads and the share sheet.
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent);

export const C = {
  ink: '#0b0b0f', cream: '#f3eee3', lime: '#c8f135', pink: '#ff4fa3', blue: '#2f5bff', orange: '#ff6a1f',
  violet: '#7a3cff', mint: '#2de2b0', yellow: '#ffd23f', red: '#ff3b3b', night: '#140a3a', deep: '#10173a',
};
export const CLUB_THEME = {
  night: { bg: C.night, fg: C.lime, accent: C.pink },
  dawn: { bg: C.orange, fg: C.ink, accent: C.yellow },
  weekend: { bg: C.pink, fg: C.ink, accent: C.lime },
  review: { bg: C.mint, fg: C.ink, accent: C.violet },
  polyglot: { bg: C.yellow, fg: C.ink, accent: C.blue },
  marathon: { bg: C.lime, fg: C.ink, accent: C.violet },
  explorer: { bg: C.blue, fg: C.cream, accent: C.yellow },
  sprinter: { bg: C.red, fg: C.ink, accent: C.yellow },
  builder: { bg: C.cream, fg: C.ink, accent: C.orange },
  bughunter: { bg: C.deep, fg: C.mint, accent: C.pink },
  office: { bg: C.blue, fg: C.cream, accent: C.lime },
};
// Club glyphs (viewBox 0 0 100 100, evenodd). Drawn in-brand instead of OS emoji.
export const CLUB_ICONS = {
  night: 'M62 16a36 36 0 1 0 22 56A30 30 0 0 1 62 16z',
  dawn: 'M26 68a24 24 0 0 1 48 0z M47 18h6v16h-6z M17 38l4-4 12 12-4 4z M83 38l-4-4-12 12 4 4z M12 74h76v7H12z',
  weekend: 'M10 56c13-15 27-15 40 0s27 15 40 0v14c-13 15-27 15-40 0s-27-15-40 0z M10 34c13-15 27-15 40 0s27 15 40 0v10c-13 15-27 15-40 0s-27-15-40 0z',
  review: 'M42 16a26 26 0 1 1 0 52a26 26 0 1 1 0-52zm0 11a15 15 0 1 0 0 30a15 15 0 1 0 0-30z M60 62l8-8 20 20-8 8z',
  polyglot: 'M14 20h46a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H34L20 68V56h-6a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6z M72 36h14a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-2v12L70 68H56a6 6 0 0 1-6-6v-2h12a10 10 0 0 0 10-10z',
  marathon: 'M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76zm0 14a24 24 0 1 0 0 48a24 24 0 1 0 0-48z M46 2h8v22h-8z',
  explorer: 'M50 10l11 29 29 11-29 11-11 29-11-29-29-11 29-11z',
  sprinter: 'M58 8L22 56h22l-8 36 40-50H54z',
  builder: 'M12 62h34v26H12z M54 62h34v26H54z M33 30h34v26H33z',
  bughunter: 'M50 26a18 22 0 1 1 0 44a18 22 0 1 1 0-44z M38 22l-9-11 5-4 9 11z M62 22l9-11-5-4-9 11z M14 38h18v6H14z M68 38h18v6H68z M14 54h18v6H14z M68 54h18v6H68z',
  office: 'M38 18h24v12h20a6 6 0 0 1 6 6v40a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V36a6 6 0 0 1 6-6h20zm7 6v6h10v-6z',
};

/* ------------------------------------------------------------------ */
/* Visual vocabulary                                                   */
/* ------------------------------------------------------------------ */
function cells({ cols = 5, rows = 1, x, y, size = 4.6, color, at = 0.3, levels }) {
  let html = '';
  for (let i = 0; i < cols * rows; i++) {
    const o = levels ? levels[i] : 1;
    html += `<i style="opacity:${o}"></i>`;
  }
  return `<div class="cells" data-cells data-at="${at}" style="left:${x}%;top:${y}%;--cs:${size}cqw;--cc:${color};grid-template-columns:repeat(${cols},var(--cs))" aria-hidden="true">${html}</div>`;
}

// Giant cropped outline word. Lives in the top band (below the bar), never behind body text.
function bgword(text, { y = 17, size = 34, color, outline = true, alpha = 0.45 } = {}) {
  const style = outline ? `color:transparent;-webkit-text-stroke:.55cqw ${color}` : `color:${color}`;
  return `<div class="bgword" data-bgword data-alpha="${alpha}" style="left:-4%;top:${y}%;font-size:${size}cqw;${style}" aria-hidden="true">${esc(text)}</div>`;
}

function band(text, { top, rotate = -5, bg, fg, rev = false } = {}) {
  const s = `${text} ■ `.repeat(8);
  return `<div class="band${rev ? ' rev' : ''}" style="top:${top}%;transform:rotate(${rotate}deg);--band-bg:${bg};--band-fg:${fg}" aria-hidden="true"><span>${esc(s)}${esc(s)}</span></div>`;
}

function starburst(color, points = 8) {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? 22 : 50;
    const a = (Math.PI * i) / points;
    d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${color}"/>`;
}

function hero(n, at, max = 48, budget = 86) {
  const txt = fmtNum(n);
  return `<p class="s-huge" data-m="hero" data-at="${at}" style="font-size:${heroSize(txt, max, budget).toFixed(1)}cqw"><span data-count="${n}">0</span></p>`;
}

/* ------------------------------------------------------------------ */
/* Slide builders                                                      */
/* ------------------------------------------------------------------ */
// The real answer lands in a random rank, so "pick the second smallest" no longer works.
function decoys(n) {
  const pick = (arr, k) => [...arr].sort(() => Math.random() - 0.5).slice(0, k);
  const below = Math.floor(Math.random() * 4);
  const mults = [...pick([0.38, 0.52, 0.68, 0.8], below), ...pick([1.25, 1.45, 1.8, 2.3, 2.9], 3 - below)];
  const out = new Set([n]);
  for (const m of mults) {
    const v = Math.max(1, Math.round(n * m * (0.96 + Math.random() * 0.08)));
    if (!out.has(v)) out.add(v);
  }
  let k = 1;
  while (out.size < 4) {
    const v = n + k * 3 + 2;
    if (!out.has(v)) out.add(v);
    k++;
  }
  return [...out].sort((a, b) => a - b);
}

function quizSlide({ id, theme, q, opts, isRight, label, onAnswer, subject }) {
  return {
    id,
    theme,
    bars: 2,
    interactive: true,
    anchor: true,
    subject,
    html: `
      <div class="content interactive">
        <p class="s-kicker" data-m="type" data-at=".05">Quiz ■</p>
        <p class="s-title" data-m="slam" data-at=".15">${q}</p>
        <div class="quiz-opts">
          ${opts.map((o, i) => `<button data-m="line" data-at="${(0.7 + react(i + 1) * 1.6).toFixed(2)}" data-v="${esc(o)}">${esc(label(o))}<span class="tick"></span></button>`).join('')}
        </div>
        <p class="quiz-result" aria-live="polite"></p>
      </div>`,
    enter(el, ctl) {
      const buttons = [...el.querySelectorAll('.quiz-opts button')];
      buttons.forEach((b) =>
        b.addEventListener('click', () => {
          const right = isRight(b.dataset.v);
          buttons.forEach((x) => {
            x.disabled = true;
            if (isRight(x.dataset.v)) {
              x.classList.add('right');
              x.querySelector('.tick').textContent = '✓';
            }
          });
          if (!right) {
            b.classList.add('wrong');
            b.querySelector('.tick').textContent = '✗';
            gsap.fromTo(b, { x: -10 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2,0.3)' });
          } else {
            gsap.fromTo(b, { scale: 1.08 }, { scale: 1, duration: 0.6, ease: 'punch' });
          }
          music.fx(right ? 'right' : 'wrong');
          const res = $('.quiz-result', el);
          res.textContent = onAnswer(right);
          gsap.fromTo(res, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'land' });
          ctl.answered();
        })
      );
    },
  };
}

function buildSlides(d, { other = false } = {}) {
  const S = [];
  const fw = d.user.name?.split(' ')[0];
  const first = esc(fw && fw.length > 3 ? fw : d.user.name || d.user.login);
  const y = d.year;
  const ls = d.days.longestStreak;

  // 1. Intro: a teaser with real numbers is the hook.
  S.push({
    id: 'intro',
    theme: { bg: C.ink, fg: C.cream, accent: C.lime },
    bars: 3,
    anchor: true,
    subject: { x: 80, y: 22, s: 14, r: 14 },
    html: `
      ${bgword(String(y), { y: 15, size: 60, color: C.lime, outline: false, alpha: 1 })}
      <div class="content">
        <img class="intro-avatar" data-m="pop" data-at=".3" src="${esc(d.user.avatarUrl)}" alt="" />
        <p class="s-title xl" data-m="slam" data-at=".5">${other ? t('introOther', first, y) : t('introHey', first)}</p>
        <p class="s-text" data-m="line" data-at="1.1">${d.lowActivity ? t('introSince', d.user.joinedYear) : t('introTease', ls.length, d.languages.length)}</p>
        <p class="s-small mono" data-m="type" data-at="1.8">→ ${t('introCta')}</p>
      </div>`,
  });

  // 2. Contribution quiz (answered on the next slide)
  if (d.totals.contributions >= 10) {
    const total = d.totals.contributions;
    S.push(
      quizSlide({
        id: 'quiz-contrib',
        theme: { bg: C.violet, fg: C.cream, accent: C.lime },
        subject: { x: 82, y: 22, s: 12, r: -10 },
        q: other ? t('quizCommitQOther', first) : t('quizCommitQ'),
        opts: decoys(total),
        label: (o) => fmtNum(Number(o)),
        isRight: (v) => Number(v) === total,
        onAnswer: (right) => {
          const m = t('quizRight');
          return right ? m[Math.floor(Math.random() * m.length)] : t('quizWrong', fmtNum(total));
        },
      })
    );
  }

  // 3. Total contributions (+ vs last year, + private hint)
  const yearPct = d.days.elapsed ? pct(d.days.active / d.days.elapsed) : 0;
  let prevLine = '';
  if (d.prev?.total > 0 && d.totals.contributions > 0) {
    const ch = Math.round(((d.totals.contributions - d.prev.total) / d.prev.total) * 100);
    if (Math.abs(ch) >= 5) prevLine = ch > 0 ? t('prevUp', d.prev.year, ch) : t('prevDown', d.prev.year, -ch);
  }
  const privateHeavy = d.mode === 'public' && d.totals.contributions > 50 && d.totals.commits < d.totals.contributions * 0.25;
  S.push({
    id: 'total',
    theme: { bg: C.lime, fg: C.ink, accent: C.violet },
    bars: 3,
    anchor: true,
    subject: { x: 82, y: 22, s: 18, r: -8 },
    html: `
      ${bgword('CONTRIBUTIONS', { y: 14, size: 26, color: C.ink })}
      <div class="content">
        <p class="s-text" data-m="line" data-at=".05">${t('totalPre', y)}</p>
        ${hero(d.totals.contributions, 0.2)}
        <p class="s-text" data-m="line" data-at=".9">${t('totalPost')}</p>
        <p class="s-small" data-m="wipe" data-at="1.4"><span class="hl">${t('totalSub', fmtNum(d.days.active), yearPct)}</span></p>
        <p class="s-small" data-m="cut" data-at="1.9">${t('totalQuip', d.totals.contributions)}</p>
        ${prevLine ? `<p class="s-small strong" data-m="cut" data-at="2.1">${prevLine}</p>` : ''}
        ${d.percentile?.top && d.percentile.top <= 50 ? `<p class="s-text" data-m="line" data-at="2.3">${t('topPct', d.percentile.top)}</p><p class="s-small mono faint" data-m="cut" data-at="2.5">${t('topPctNote', fmtNum(d.percentile.sample))}</p>` : ''}
        ${d.privateIncluded ? `<p class="s-small mono" data-m="type" data-at="2.2">${t('privateIncluded')}</p>` : ''}
        ${privateHeavy && !other ? `<p class="s-small mono" data-m="type" data-at="2.3">🔒 ${t('privateHeavy')}</p>` : ''}
      </div>`,
  });

  // 4. Code archive
  if (d.totals.contributions > 0) {
    S.push({
      id: 'archive',
      theme: { bg: C.deep, fg: C.cream, accent: C.lime },
      bars: 4,
      subject: { x: 86, y: 18, s: 9, r: 20 },
      html: `
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('archiveTitle')} ■ ${y}</p>
          <p class="s-title" data-m="slam" data-at=".15">${t('archiveSub')}</p>
          ${monthsGrid(d)}
          ${d.days.busiest.date ? `<p class="s-text" data-m="line" data-at="2.5">${t('busiest', fmtDate(d.days.busiest.date), fmtNum(d.days.busiest.count))}${t('busyQuip', d.days.busiest.count) ? ` ${t('busyQuip', d.days.busiest.count)}` : ''}</p>` : ''}
        </div>`,
      anim(el, tl) {
        el.querySelectorAll('.mg').forEach((m, i) => {
          tl.fromTo(m.querySelectorAll('i:not(.pad)'), { scale: 0 }, { scale: 1, duration: 0.3, ease: 'punch', stagger: { each: 0.006 } }, 0.5 + i * 0.11);
          tl.fromTo(m.previousElementSibling, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0.5 + i * 0.11);
        });
        const peak = el.querySelector('.mg i.peak');
        if (peak) tl.fromTo(peak, { scale: 1 }, { scale: 1.9, duration: 0.45, ease: 'punch' }, 2.1);
      },
    });
  }

  // 5. Streak + longest break (skipped when there is no streak worth celebrating)
  const br = d.days.longestBreak;
  if (ls.length >= 2) S.push({
    id: 'streak',
    theme: { bg: C.orange, fg: C.ink, accent: C.cream },
    bars: 3,
    anchor: true,
    subject: { x: 80, y: 22, s: 14, r: 45 },
    html: `
      ${band('STREAK', { top: 12, rotate: -4, bg: C.ink, fg: C.orange, rev: true })}
      <div class="content">
        <p class="s-text" data-m="line" data-at=".05">${t('streakPre')}</p>
        <div class="streak-row">${hero(ls.length, 0.2, 48, 58)}<p class="s-big" data-m="slam" data-at=".6">${t('days')}</p></div>
        ${cells({ cols: Math.min(12, Math.max(2, ls.length)), x: 0, y: 0, size: 5.2, color: C.ink, at: 1.0 }).replace('class="cells"', 'class="cells inline"')}
        <p class="s-text" data-m="line" data-at="1.4">${ls.length > 1 ? t('streakSub', fmtDate(ls.start), fmtDate(ls.end)) : t('streakNone')}</p>
        <p class="s-small strong" data-m="cut" data-at="1.9">${t('streakQuip', ls.length)}</p>
        ${br?.length >= 5 ? `<p class="s-small" data-m="cut" data-at="2.3">${t('breakLine', br.length, fmtDate(br.start), fmtDate(br.end))}</p>` : ''}
      </div>`,
  });

  // 5b. Covert operations: work we can count but not see.
  const hiddenShare = d.totals.contributions ? d.hiddenWork / d.totals.contributions : 0;
  if (d.hiddenWork >= 20 && hiddenShare >= 0.2) {
    const bars = Array.from({ length: 6 }, (_, i) => `<i style="width:${[92, 64, 80, 48, 72, 56][i]}%"></i>`).join('');
    S.push({
      id: 'hidden',
      theme: { bg: C.ink, fg: C.cream, accent: C.lime },
      bars: 3,
      anchor: true,
      subject: { x: 82, y: 22, s: 12, r: 0, c: C.ink },
      html: `
        <div class="redacted" aria-hidden="true">${bars}</div>
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('hiddenKicker')}</p>
          ${hero(d.hiddenWork, 0.2)}
          <p class="s-text" data-m="line" data-at=".9">${t('hiddenLine')}</p>
          <p class="s-small" data-m="cut" data-at="1.5">${t('hiddenSub')}</p>
          ${d.privateIncluded ? `<p class="s-small mono faint" data-m="type" data-at="2.1">${t('hiddenOrg')}</p>` : ''}
        </div>`,
      anim(el, tl) {
        tl.fromTo(el.querySelectorAll('.redacted i'), { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'whip', stagger: (i) => react(i) * 1.4, transformOrigin: 'left center' }, 0.3);
      },
    });
  }

  // 6. Language quiz + 7. Languages
  if (d.languages.length) {
    const top = d.languages[0].name;
    const pool = [...d.languages.slice(1, 4).map((l) => l.name), 'JavaScript', 'Python', 'TypeScript', 'Go', 'Rust', 'Java', 'C++'];
    const opts = [top, ...[...new Set(pool.filter((n) => n !== top))].slice(0, 3)].sort(() => Math.random() - 0.5);
    S.push(
      quizSlide({
        id: 'quiz-lang',
        theme: { bg: C.blue, fg: C.cream, accent: C.pink },
        subject: { x: 82, y: 22, s: 14, r: 30 },
        q: other ? t('quizLangQOther', first) : t('quizLangQ'),
        opts,
        label: (o) => o,
        isRight: (v) => v === top,
        onAnswer: (right) => (right ? t('langRight') : t('langWrong', top)),
      })
    );

    const langs = d.languages.slice(0, 5);
    S.push({
      id: 'languages',
      theme: { bg: C.cream, fg: C.ink, accent: C.blue },
      bars: 3,
      anchor: true,
      subject: { x: 84, y: 22, s: 13, r: -14 },
      html: `
        ${bgword(langs[0].name.toUpperCase(), { y: 14, size: 30, color: C.ink })}
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">Top 5</p>
          <p class="s-title" data-m="slam" data-at=".15">${t('langTitle')}</p>
          <div class="bars">
            ${langs
              .map(
                (l, i) => `<div class="bar" data-m="line" data-at="${(0.6 + react(i) * 1.8).toFixed(2)}" style="--c:${esc(l.color)}">
                  <span class="rank">#${i + 1}</span>
                  <span class="lw"><span class="lname">${esc(l.name)}</span><span class="track"><span class="fill" data-w="${Math.max(4, (l.share / langs[0].share) * 100)}"></span></span></span>
                  <span class="pct">${l.share < 0.01 ? '<1' : pct(l.share)}%</span>
                </div>`
              )
              .join('')}
          </div>
          <p class="s-text" data-m="line" data-at="2.2">${t('langQuip', langs[0].name)}</p>
        </div>`,
      anim(el, tl) {
        el.querySelectorAll('.fill').forEach((f, i) => {
          tl.fromTo(f, { width: '0%' }, { width: `${f.dataset.w}%`, duration: 0.6 + (f.dataset.w / 100) * 0.6, ease: 'heavy' }, 0.8 + react(i) * 1.8);
        });
      },
    });
  }

  // 8. Code age
  if (d.codeAge) {
    const era = t('eras').find(([lim]) => d.codeAge.year < lim)[1];
    S.push({
      id: 'code-age',
      theme: { bg: C.pink, fg: C.ink, accent: C.cream },
      bars: 3,
      anchor: true,
      subject: { x: 82, y: 22, s: 12, r: 0 },
      html: `
        ${bgword(String(d.codeAge.year), { y: 13, size: 58, color: C.ink })}
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('codeAgeTitle')}</p>
          ${hero(d.codeAge.age, 0.2)}
          <p class="s-text" data-m="line" data-at="1">${t('codeAgeLine', d.codeAge.age)} ${t('codeAgeSub', `<span class="hl">${d.codeAge.year}</span>`)}</p>
          <p class="s-small" data-m="cut" data-at="1.7">${esc(era)}</p>
        </div>`,
    });
  }

  // 9. Repo sprint
  if (d.repos.length) {
    S.push({
      id: 'race',
      theme: { bg: C.ink, fg: C.cream, accent: C.lime },
      bars: 4,
      subject: { x: 86, y: 18, s: 8, r: 0 },
      html: `
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('raceTitle')}</p>
          <p class="s-title" data-m="slam" data-at=".15">${t('raceSub')}</p>
          <div class="race-wrap" data-m="cut" data-at=".6"><div class="race"></div></div>
          <p class="race-month mono"></p>
          <p class="s-text race-win"></p>
        </div>`,
      anim(el, tl) {
        raceTimeline(el, d, tl, 0.7);
      },
    });
  }

  // 10. Clock (skipped when commit times look like UTC containers)
  if (d.hours.sample >= 10 && d.hours.reliable !== false) {
    const h = d.hours.peakHour;
    const persona = t('hourQuip', h);
    S.push({
      id: 'clock',
      theme: { bg: C.night, fg: C.cream, accent: C.pink },
      bars: 3,
      subject: { x: 86, y: 18, s: 10, r: 45 },
      html: `
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('clockTitle')}</p>
          ${clockSvg(d.hours.counts, h)}
          <p class="s-text" data-m="line" data-at="2">${t('clockSub', `<span class="hl">${String(h).padStart(2, '0')}:00</span>`)}</p>
          <p class="s-small" data-m="cut" data-at="2.5">${persona}</p>
        </div>`,
      anim(el, tl) {
        tl.fromTo(el.querySelector('.hand'), { rotate: 0 }, { rotate: 360 + (h / 24) * 360, duration: 1.4, ease: 'whip', svgOrigin: '50 50' }, 0.2);
        // Petals grow outward by drawing their stroke (no transforms: they stay on the circle).
        el.querySelectorAll('.petal').forEach((p, i) => {
          const L = Number(p.dataset.len);
          tl.fromTo(p, { attr: { 'stroke-dashoffset': L } }, { attr: { 'stroke-dashoffset': 0 }, duration: 0.45, ease: 'land' }, 0.3 + (i / 24) * 1.2);
        });
        const peak = el.querySelector('.petal.peak');
        if (peak) tl.to(peak, { attr: { 'stroke-width': 6.5 }, duration: 0.25, ease: 'punch', yoyo: true, repeat: 1 }, 1.65);
      },
    });
  }

  // 11. Week & month
  const wd = d.days.weekday;
  const topDay = wd.indexOf(Math.max(...wd));
  const lowDay = wd.indexOf(Math.min(...wd));
  const topMonth = d.days.months.indexOf(Math.max(...d.days.months));
  const order = [1, 2, 3, 4, 5, 6, 0];
  const maxW = Math.max(1, ...wd);
  if (d.totals.contributions > 0) {
    const beat = wd[lowDay] > 0 ? Math.round(((wd[topDay] - wd[lowDay]) / wd[lowDay]) * 100) : null;
    S.push({
      id: 'week',
      theme: { bg: C.yellow, fg: C.ink, accent: C.violet },
      bars: 3,
      subject: { x: 82, y: 19, s: 12, r: -20 },
      html: `
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('weekTitle')}</p>
          <p class="s-big" data-m="slam" data-at=".15">${esc(t('weekdays')[topDay])}</p>
          <div class="vbars">
            ${order
              .map((i) => `<div class="vbar${i === topDay ? ' top' : ''}"><span class="v">${fmtNum(wd[i])}</span><span class="col"><i data-h="${Math.max(4, (wd[i] / maxW) * 100)}"></i></span><span class="d">${t('weekdaysShort')[i]}</span></div>`)
              .join('')}
          </div>
          ${beat !== null && beat >= 10 ? `<p class="s-text" data-m="line" data-at="1.8">${t('weekCompare', esc(t('weekdays')[topDay]), esc(t('weekdays')[lowDay]), beat)}</p>` : ''}
          <p class="s-small strong" data-m="cut" data-at="2.0">${t('dayQuip', topDay)}</p>
          <p class="s-small" data-m="wipe" data-at="2.4">${t('monthSub', `<span class="hl">${esc(t('months')[topMonth])}</span>`)}</p>
        </div>`,
      anim(el, tl) {
        el.querySelectorAll('.vbar').forEach((b, k) => {
          const bar = b.querySelector('i');
          tl.fromTo(bar, { height: '0%' }, { height: `${bar.dataset.h}%`, duration: 0.7, ease: 'heavy' }, 0.6 + react(k) * 1.2);
          tl.fromTo(b.querySelectorAll('.v,.d'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 1 + react(k) * 1.2);
        });
        const top = el.querySelector('.vbar.top i');
        if (top) tl.fromTo(top, { y: 0 }, { y: '-2cqw', duration: 0.3, ease: 'punch', yoyo: true, repeat: 1 }, 1.6);
      },
    });
  }

  // 12. Collaboration
  const collab = d.totals.prs + d.totals.reviews + d.totals.issues;
  // Counts may be incomplete when a large share of work is in repos we can't read.
  const partial = d.hiddenWork > 0 && d.totals.contributions && d.hiddenWork / d.totals.contributions >= 0.2;
  const plus = partial ? '+' : '';
  if (collab > 0 || d.totals.reposContributedTo > 1) {
    const repoCount = `${d.totals.reposContributedTo}${d.totals.reposCapped || d.hiddenWork / Math.max(1, d.totals.contributions) >= 0.2 ? '+' : ''}`;
    S.push({
      id: 'collab',
      theme: { bg: C.mint, fg: C.ink, accent: C.violet },
      bars: 3,
      anchor: true,
      subject: { x: 82, y: 22, s: 14, r: 10 },
      html: `
        ${bgword('MERGE', { y: 13, size: 44, color: C.ink })}
        <div class="content">
          <p class="s-title" data-m="slam" data-at=".1">${t('collabTitle')}</p>
          <div class="tiles-grid">
            <div class="tile solid" data-m="pop" data-at=".5"><div class="n"><span data-count="${d.totals.prs}">0</span>${plus}</div><div class="l">${t('prs')}</div></div>
            <div class="tile" data-m="pop" data-at="${(0.5 + react(1) * 2).toFixed(2)}"><div class="n" data-count="${d.totals.reviews}">0</div><div class="l">${t('reviews')}</div></div>
            <div class="tile" data-m="pop" data-at="${(0.5 + react(2) * 2).toFixed(2)}"><div class="n" data-count="${d.totals.issues}">0</div><div class="l">${t('issues')}</div></div>
            <div class="tile solid" data-m="pop" data-at="${(0.5 + react(3) * 2).toFixed(2)}"><div class="n">${repoCount}</div><div class="l">${t('reposContrib')}</div></div>
          </div>
          <p class="s-text" data-m="line" data-at="1.8">${collabPersona(d)}</p>
        </div>`,
    });
  }

  // 13. Commit messages: percentages (sample-based) + the most chaotic message.
  const cw = d.commitWords;
  if (cw.sample >= 15) {
    const lines = [];
    const fixP = Math.round((cw.fix / cw.sample) * 100);
    if (fixP >= 3) lines.push(t('fixPct', fixP));
    if (cw.wip) lines.push(t('wipLine', fmtNum(cw.wip)));
    if (cw.topWord) lines.push(t('topWordLine', esc(cw.topWord.word), fmtNum(cw.topWord.count)));
    const pickFirst = cw.first && !/^v?\d+(\.\d+)+/.test(cw.first.message);
    const card = cw.chaos ? { title: t('chaosTitle'), c: cw.chaos } : pickFirst ? { title: t('firstTitle'), c: cw.first } : null;
    const tail = 0.7 + lines.length * 0.45;
    S.push({
      id: 'words',
      theme: { bg: C.red, fg: C.ink, accent: C.yellow },
      bars: 4,
      anchor: true,
      subject: { x: 84, y: 20, s: 11, r: 12 },
      html: `
        ${cw.topWord ? bgword(`“${cw.topWord.word}”`, { y: 13, size: 34, color: C.ink }) : ''}
        <div class="content">
          <p class="s-title" data-m="slam" data-at=".1">${t('wordsTitle')}</p>
          ${lines.map((l, i) => `<p class="s-text" data-m="cut" data-at="${(0.7 + i * 0.45).toFixed(2)}">${l}</p>`).join('')}
          ${
            card
              ? `<div class="commit-card" data-m="pop" data-at="${tail.toFixed(2)}">
                  <div class="meta">// ${card.title}</div>
                  <div class="msg" data-m="type" data-at="${(tail + 0.35).toFixed(2)}">“${esc(card.c.message)}”</div>
                  <div class="meta">${esc(card.c.repo)} · ${fmtDate(card.c.date)}</div>
                </div>`
              : ''
          }
          <p class="s-small mono faint" data-m="cut" data-at="${(tail + 0.6).toFixed(2)}">* ${t('sampleNote', fmtNum(cw.sample))}</p>
        </div>`,
    });
  }

  // 14. New repos & stars (all-time label, this year's stars only for new repos)
  if (d.created.count || d.starsTotal) {
    S.push({
      id: 'stars',
      theme: { bg: C.blue, fg: C.cream, accent: C.yellow },
      bars: 3,
      anchor: true,
      subject: { x: 82, y: 22, s: 13, r: 45 },
      html: `
        ${[[10, 14, 12, 0.5], [70, 30, 9, 0.8], [40, 22, 14, 1.0]]
          .map(([x, yy, s, a]) => `<svg class="deco twinkle" data-m="pop" data-at="${a}" viewBox="0 0 100 100" style="left:${x}%;top:${yy}%;width:${s}cqw;height:${s}cqw" aria-hidden="true">${starburst(C.yellow, 4)}</svg>`)
          .join('')}
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('starsTitle')}</p>
          ${hero(d.created.count, 0.2)}
          <p class="s-text" data-m="line" data-at=".9">${t('createdLine', fmtNum(d.created.count))}</p>
          ${d.created.stars ? `<p class="s-text" data-m="line" data-at="1.4">${t('createdStars', fmtNum(d.created.stars))}</p>` : ''}
          ${d.starsTotal ? `<p class="s-small" data-m="cut" data-at="1.9">${t('starsAllTime', fmtNum(d.starsTotal))}</p>` : ''}
          ${d.shiniest?.stars ? `<p class="s-small" data-m="cut" data-at="2.3">${t('shiniest', esc(d.shiniest.name), fmtNum(d.shiniest.stars))}</p>` : ''}
        </div>`,
    });
  }

  // 14b. Dev twin
  if (d.twin && !d.lowActivity) {
    const tw = d.twin;
    S.push({
      id: 'twin',
      theme: { bg: C.cream, fg: C.ink, accent: C.pink },
      bars: 3,
      anchor: true,
      subject: { x: 50, y: 30, s: 10, r: 45 },
      html: `
        <div class="content">
          <p class="s-kicker" data-m="type" data-at=".05">${t('twinTitle')}</p>
          <div class="twin-pair">
            <img data-m="pop" data-at=".3" src="${esc(d.user.avatarUrl)}" alt="" />
            <span class="eq" data-m="pop" data-at=".7">=</span>
            <img data-m="pop" data-at=".5" src="${esc(tw.avatarUrl)}" alt="" />
          </div>
          <p class="s-title" data-m="slam" data-at=".9">${esc(tw.name)}</p>
          <p class="s-text" data-m="line" data-at="1.5">${t('twinLine', esc(tw.login))}</p>
          <p class="s-small faint" data-m="cut" data-at="2.1">${t('twinSub')}</p>
        </div>`,
    });
  }

  // 15. Club reveal: the travelling square becomes the drum, then bursts into tiles.
  const ct = CLUB_THEME[d.club.key];
  const [clubName, clubDesc] = t('clubs')[d.club.key];
  const ev = d.club.evidence;
  S.push({
    id: 'club',
    theme: ct,
    bars: 5,
    subject: { x: 50, y: 60, s: 26, r: 0 },
    html: `
      <div class="drum"><p class="s-title">${t('clubIntro')}</p></div>
      ${band(clubName.toUpperCase(), { top: 94, rotate: -3, bg: ct.fg, fg: ct.bg })}
      <div class="content" style="text-align:center">
        <p class="s-text" data-m="cut" data-at="2.3">${t('clubJoin')}</p>
        <div class="club-badge" data-m="drop" data-at="2.35">
          <svg class="burst" viewBox="0 0 100 100" aria-hidden="true">${starburst(ct.fg, 12)}</svg>
          <svg class="glyph" viewBox="0 0 100 100" aria-hidden="true"><path d="${CLUB_ICONS[d.club.key]}" fill="${ct.bg}" fill-rule="evenodd"/></svg>
        </div>
        <span class="club-role" data-m="track" data-at="3.1">${t('roleLabel', d.club.key, d.club.role)}</span>
        <p class="club-name" data-m="slam" data-at="3.3">${esc(clubName)}</p>
        ${ev ? `<p class="s-text evidence" data-m="wipe" data-at="3.9">${t('evidence')[ev.kind](ev.value)}</p>` : ''}
        <p class="s-small" data-m="line" data-at="4.3">${esc(clubDesc)}</p>
      </div>`,
    anim(el, tl) {
      const drum = el.querySelector('.drum');
      const chars = splitFor(drum.querySelector('.s-title'));
      const subj = $('#subject');
      tl.fromTo(chars, { yPercent: 120 }, { yPercent: 0, duration: 0.6, ease: 'land', stagger: 0.025 }, 0.05);
      // Four pulses on the beat: the square is the drum.
      tl.fromTo(subj, { scale: 1 }, { scale: 1.14, duration: BEAT / 2, ease: 'power2.out', yoyo: true, repeat: 1, immediateRender: false }, 0.75);
      tl.to(drum, { x: '-1cqw', duration: BEAT / 4, repeat: 7, yoyo: true, ease: 'none' }, 0.1);
      tl.to(chars, { yPercent: -120, duration: 0.4, ease: 'whip', stagger: 0.012 }, 1.8);
      tl.to(subj, { scale: 2.4, autoAlpha: 0, duration: 0.3, ease: 'whip' }, 2.0);
      tl.set(drum, { autoAlpha: 0 }, 2.25);
      tl.add(() => tileBurst(ct.accent), 2.0);
      tl.set(subj, { scale: 1, autoAlpha: 1, width: 0, height: 0 }, 2.35);
      tl.to(el.querySelector('.club-badge .burst'), { rotate: 360, duration: 24, ease: 'none', repeat: -1, transformOrigin: '50% 50%' }, 2.35);
    },
  });

  // 16. Summary
  S.push({
    id: 'summary',
    theme: { bg: ct.bg, fg: ct.fg, accent: ct.accent },
    bars: Infinity,
    interactive: true,
    subject: { x: 50, y: 50, s: 0, r: 0 },
    html: `
      <div class="content interactive summary">
        ${other ? `<div class="sum-card" data-m="pop" data-at=".1">${summaryCard(d)}</div>` : `
        <div class="share-pick" data-m="pop" data-at=".1">
          <div class="share-carousel" data-carousel>
            ${shareTemplates(d).map((n) => `<figure class="share-slot" data-tpl="${n}"><div class="share-skel"></div></figure>`).join('')}
          </div>
          <div class="share-dots">${shareTemplates(d).map((n, i) => `<button type="button" data-dot="${i}" aria-label="${n}"></button>`).join('')}</div>
          <p class="share-hint mono">← ${t('pickCard')} →</p>
        </div>`}
        <div class="sum-actions">
          ${other ? `<button class="btn btn-accent wide" data-act="mine" data-m="line" data-at=".4">${t('seeYours')}</button>` : ''}
          ${!other ? `<button class="btn btn-accent wide" data-act="story" data-m="line" data-at=".4">＋ ${t('storyAdd')}</button>` : ''}
          <button class="btn btn-dark" data-act="share" data-m="line" data-at=".5">↗ ${t('share')}</button>
          ${other ? '' : `<button class="btn btn-dark" data-act="vs" data-m="line" data-at=".55">⚔ ${t('compare')}</button>`}
          <div class="icon-row wide" data-m="line" data-at=".65">
            <button class="icon-pill" data-act="download" aria-label="${t('download')}" title="${t('download')}">⬇</button>
            ${!other && !IN_APP ? `<button class="icon-pill" data-act="video" aria-label="${t('video')}" title="${t('video')}" hidden>▶</button>` : ''}
            <button class="icon-pill" data-act="badge" aria-label="${t('badge')}" title="${t('badge')}">▣</button>
            <button class="icon-pill" data-act="replay" aria-label="${t('replay')}" title="${t('replay')}">↺</button>
            <button class="icon-pill" data-act="new" aria-label="${t('newUser')}" title="${t('newUser')}">@</button>
          </div>
          ${!other && (d.privateIncluded || me?.poolEnabled) ? `<details class="more wide" data-m="cut" data-at=".75">
            <summary>${t('moreSettings')}</summary>
            ${d.privateIncluded ? `<label class="private-toggle"><input type="checkbox" data-private-names /> ${t('privateNames')}</label>
              <p class="pool-info">${t('disconnectInfo')} <a href="/api/auth/logout">${t('disconnect')}</a> · <a href="https://github.com/settings/installations" target="_blank" rel="noopener">${t('uninstall')}</a></p>` : ''}
            ${poolButton(d, other)}
          </details>` : ''}
        </div>
      </div>`,
    enter(el, ctl) {
      ctl.answered(true);
      if (!other) setupCarousel(el, d);
      const vb = el.querySelector('[data-act="video"]');
      if (vb && 'VideoEncoder' in window) vb.hidden = false;
      el.querySelectorAll('[data-act]').forEach((b) => {
        b.onclick = () => summaryAction(b.dataset.act, d, b);
      });
    },
  });

  return S;
}

// Opt-in pool control: only shown on your own Wrapped (or as a sign-in prompt).
function poolButton(d, other) {
  if (other || !me?.poolEnabled) return '';
  const self = me.login && me.login.toLowerCase() === d.user.login.toLowerCase();
  if (self) {
    return `<button class="btn btn-light wide pool-btn" data-act="pool" data-m="line" data-at=".6">${me.poolMember ? `✓ ${t('poolLeave')}` : `＋ ${t('poolJoin')}`}</button>
      <p class="pool-info wide" data-m="cut" data-at=".7">${t('poolInfo')}</p>`;
  }
  if (!me.login && me.oauthEnabled) {
    return `<a class="btn btn-light wide pool-btn" href="/api/auth/login" data-m="line" data-at=".6">＋ ${t('poolSignIn')}</a>`;
  }
  return '';
}

// Who you are on a team, from the mix of PRs, reviews, issues and repos.
// A stable "random" pick per user, so the same person always sees the same line.
function variant(list, d) {
  let h = 0;
  for (const ch of d.user.login) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

function collabPersona(d) {
  const { prs, reviews, issues, commits, reposContributedTo: repos } = d.totals;
  const p = t('collabTypes');
  const say = (key, n) => variant(p[key], d)(n === undefined ? undefined : fmtNum(n));
  if (reviews >= 10 && reviews >= prs) return say('reviewer', reviews);
  if (prs >= 50) return say('prMachine', prs);
  if (issues >= 10 && issues >= prs) return say('issueHunter', issues);
  if (repos >= 10) return say('explorer', repos);
  if (prs + reviews >= 20 || prs + reviews + issues > commits * 0.15) return say('team');
  if (commits >= 300) return say('army', commits);
  return say('solo');
}

function splitFor(el) {
  const words = el.textContent.split(/(\s+)/);
  el.innerHTML = words
    .map((w) => (/^\s+$/.test(w) ? w : `<span class="w">${[...w].map((c) => `<span class="c">${esc(c)}</span>`).join('')}</span>`))
    .join('');
  return el.querySelectorAll('.c');
}

function monthsGrid(d) {
  const cal = d.calendar;
  const start = new Date(`${d.calendarStart}T12:00:00`);
  const max = Math.max(1, ...cal);
  const q = [0, max * 0.15, max * 0.35, max * 0.6];
  const months = Array.from({ length: 12 }, () => []);
  for (let i = 0; i < cal.length; i++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + i);
    months[dt.getMonth()].push({ c: cal[i], iso: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}` });
  }
  const names = t('months');
  return `<div class="months-grid">${months
    .map((days, m) => {
      const pad = (new Date(d.year, m, 1).getDay() + 6) % 7;
      const total = new Date(d.year, m + 1, 0).getDate();
      let html = '<i class="pad"></i>'.repeat(pad);
      for (let k = 0; k < total; k++) {
        const day = days[k];
        if (!day) {
          html += '<i class="future"></i>';
          continue;
        }
        const lvl = day.c === 0 ? '' : day.c <= q[1] ? 'l1' : day.c <= q[2] ? 'l2' : day.c <= q[3] ? 'l3' : 'l4';
        const peak = d.days.busiest.date && day.iso === d.days.busiest.date ? ' peak' : '';
        html += `<i class="${lvl}${peak}"></i>`;
      }
      return `<div><div class="mg-name">${esc(names[m].slice(0, 3))}</div><div class="mg">${html}</div></div>`;
    })
    .join('')}</div>`;
}

function clockSvg(counts, peak) {
  const max = Math.max(1, ...counts);
  const r0 = 17;
  const R = 46;
  let petals = '';
  for (let i = 0; i < 24; i++) {
    const a = ((i / 24) * 360 - 90) * (Math.PI / 180);
    const len = counts[i] ? r0 + 4 + (counts[i] / max) * (R - r0 - 4) : r0 + 1.5;
    const isPeak = i === peak;
    const L = (len - r0).toFixed(2);
    petals += `<line class="petal${isPeak ? ' peak' : ''}" data-len="${L}" stroke-dasharray="${L} ${L}" x1="${(50 + r0 * Math.cos(a)).toFixed(2)}" y1="${(50 + r0 * Math.sin(a)).toFixed(2)}" x2="${(50 + len * Math.cos(a)).toFixed(2)}" y2="${(50 + len * Math.sin(a)).toFixed(2)}" stroke="${isPeak ? 'var(--accent)' : 'var(--fg)'}" stroke-width="${isPeak ? 4 : 3}" stroke-linecap="round" opacity="${isPeak ? 1 : 0.85}"/>`;
  }
  const labels = [0, 6, 12, 18]
    .map((h) => {
      const a = ((h / 24) * 360 - 90) * (Math.PI / 180);
      return `<text x="${(50 + 10.5 * Math.cos(a)).toFixed(1)}" y="${(50 + 10.5 * Math.sin(a) + 1.8).toFixed(1)}" font-size="5" text-anchor="middle" fill="currentColor" opacity=".75" font-family="JetBrains Mono">${h}</text>`;
    })
    .join('');
  // The hand sits inside the ring like a real clock hand.
  const hand = '<line class="hand" x1="50" y1="50" x2="50" y2="36" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round"/><circle cx="50" cy="50" r="2.2" fill="var(--accent)"/>';
  return `<svg class="clock" viewBox="0 0 100 100" aria-hidden="true">${hand}${petals}${labels}</svg>`;
}

function raceTimeline(el, d, tl, at) {
  const box = $('.race', el);
  const monthEl = $('.race-month', el);
  const win = $('.race-win', el);
  const colors = [C.lime, C.pink, C.mint, C.yellow, C.orange];
  const race = d.race.length ? d.race : d.repos.map((r) => ({ name: r.nameWithOwner, months: [] }));
  const finals = d.repos.map((r) => r.commits);
  // Only animate months if the sample covers several of them; otherwise one honest grow.
  const monthsCovered = new Set(race.flatMap((r) => r.months.map((v, m) => (v > 0 ? m : -1)).filter((m) => m >= 0))).size;
  const hasMonths = monthsCovered >= 4;
  box.innerHTML = race
    .map((r, i) => `<div class="race-row" style="--c:${colors[i]}"><div class="fill"></div><span class="name">${esc(r.name.split('/')[1] || r.name)}</span><span class="val">0</span></div>`)
    .join('');
  const rows = [...box.children];
  const rowH = 13;
  box.style.height = `${rows.length * rowH}cqw`;
  const names = t('months');

  const frames = [];
  if (hasMonths) {
    const cum = race.map(() => 0);
    for (let m = 0; m < 12; m++) {
      race.forEach((r, i) => (cum[i] += r.months[m] || 0));
      frames.push({
        vals: cum.map((v, i) => (v / (race[i].months.reduce((a, b) => a + b, 0) || 1)) * (finals[i] ?? v)),
        label: names[m],
      });
    }
  }
  frames.push({ vals: finals, label: hasMonths ? `${names[11]} ✓` : '' });

  const state = race.map(() => ({ v: 0 }));
  const render = () => {
    const vals = state.map((s) => s.v);
    const max = Math.max(1, ...vals);
    const order = vals.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    order.forEach(([v, i], rank) => {
      rows[i].style.transform = `translateY(${rank * rowH}cqw)`;
      rows[i].querySelector('.fill').style.width = `${Math.max(2, (v / max) * 78)}%`;
      rows[i].querySelector('.val').textContent = fmtNum(Math.round(v));
    });
  };
  render();
  // One month per half-beat keeps the race on the music.
  const step = hasMonths ? BEAT / 2 : 1.2;
  frames.forEach((f, k) => {
    const s = at + k * step;
    tl.add(() => (monthEl.textContent = f.label), s);
    state.forEach((st, i) => tl.to(st, { v: f.vals[i], duration: step, ease: hasMonths ? 'none' : 'heavy', onUpdate: i === 0 ? render : undefined }, s));
  });
  const end = at + frames.length * step;
  win.innerHTML = t('raceWinner', `<span class="hl">${esc(d.repos[0].name)}</span>`);
  tl.fromTo(win, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'land' }, end);
  tl.fromTo(rows[0], { scale: 1 }, { scale: 1.04, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.out' }, end);
}

function summaryCard(d) {
  const clubName = t('clubs')[d.club.key][0];
  return `
    <div class="sum-head">
      <img src="${esc(d.user.avatarUrl)}" alt="" />
      <div><div class="who">${esc(d.user.name || d.user.login)}</div><div class="yr">@${esc(d.user.login)} · Coder Wrapped ${d.year}</div></div>
    </div>
    <div class="sum-club"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${CLUB_ICONS[d.club.key]}" fill="currentColor" fill-rule="evenodd"/></svg><div><div class="l">${t('roleLabel', d.club.key, d.club.role)}</div><div class="n">${esc(clubName)}</div></div></div>
    <div class="sum-cols">
      <div><h4>${t('topLangs')}</h4><ol>${d.languages.slice(0, 3).map((l, i) => `<li><span>${i + 1}</span>${esc(l.name)}</li>`).join('') || '<li>—</li>'}</ol></div>
      <div><h4>${t('topRepos')}</h4><ol>${d.repos.slice(0, 3).map((r, i) => `<li><span>${i + 1}</span>${esc(r.name)}</li>`).join('') || '<li>—</li>'}</ol></div>
    </div>
    <div class="sum-stats">
      <div><div class="l">${t('contributions')}</div><div class="n">${fmtNum(d.totals.contributions)}</div></div>
      <div><div class="l">${t('longestStreak')}</div><div class="n">${fmtNum(d.days.longestStreak.length)} ${t('days')}</div></div>
      <div><div class="l">${t('codeAge')}</div><div class="n">${d.codeAge ? d.codeAge.age : '—'}</div></div>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Beat clock                                                          */
/* ------------------------------------------------------------------ */
// One master clock (seconds) that stops while paused. The music is started on
// the same grid, so slide changes land on bar lines.
const clock = {
  acc: 0, last: performance.now(), running: true,
  now() {
    const n = performance.now();
    if (this.running) this.acc += (n - this.last) / 1000;
    this.last = n;
    return this.acc;
  },
  pause() { this.now(); this.running = false; },
  resume() { this.now(); this.running = true; },
};
let gridOrigin = 0;
const nextGrid = (t0, unit) => gridOrigin + Math.ceil((t0 - gridOrigin) / unit - 1e-6) * unit;

/* ------------------------------------------------------------------ */
/* Stage: tile transitions + persistent subject                        */
/* ------------------------------------------------------------------ */
const grid = { cols: 6, rows: 11, cells: [] };

function buildTiles() {
  const { width, height } = $('#stage').getBoundingClientRect();
  if (!width) return;
  grid.rows = Math.ceil((grid.cols * height) / width);
  const host = $('#tiles');
  host.style.gridTemplateColumns = `repeat(${grid.cols}, 1fr)`;
  host.style.gridTemplateRows = `repeat(${grid.rows}, ${width / grid.cols}px)`;
  host.innerHTML = '<i></i>'.repeat(grid.cols * grid.rows);
  grid.cells = [...host.children];
  gsap.set(grid.cells, { scale: 0 });
}

function subjectOrigin() {
  const stage = $('#stage').getBoundingClientRect();
  const s = $('#subject').getBoundingClientRect();
  const cx = (s.left + s.width / 2 - stage.left) / stage.width;
  const cy = (s.top + s.height / 2 - stage.top) / stage.height;
  const col = Math.min(grid.cols - 1, Math.max(0, Math.floor(cx * grid.cols)));
  const row = Math.min(grid.rows - 1, Math.max(0, Math.floor(cy * grid.rows)));
  return row * grid.cols + col;
}

function subjectProps(slide) {
  const sub = slide.subject;
  return {
    left: `${sub.x}%`, top: `${sub.y}%`, width: `${sub.s}cqw`, height: `${sub.s}cqw`,
    rotate: sub.r, backgroundColor: sub.c || slide.theme.accent, xPercent: -50, yPercent: -50,
  };
}

// While travelling, the subject flies above the tiles. Once it lands it is parked inside
// the slide, under the text layer, so it never covers headlines or numbers.
function liftSubject() {
  const el = $('#subject');
  if (el.parentElement !== $('#stage')) $('#stage').insertBefore(el, $('#flash'));
  el.classList.remove('parked');
}

function parkSubject() {
  const el = $('#subject');
  if (!player.el) return;
  // In-flow text (titles, numbers, options) gets its own layer above the parked subject.
  for (const c of player.el.children) {
    if (c === el) continue;
    const cs = getComputedStyle(c);
    if (cs.position === 'static') c.style.position = 'relative';
    if (cs.position !== 'absolute' && cs.zIndex === 'auto') c.style.zIndex = '3';
  }
  player.el.appendChild(el);
  el.classList.add('parked');
}

// Travel on an arc during the cover phase, squash on landing.
function moveSubject(slide) {
  const el = $('#subject');
  const to = subjectProps(slide);
  liftSubject();
  player.subjTl?.kill();
  player.subjTl = gsap.timeline({ onComplete: parkSubject });
  return player.subjTl
    .to(el, { ...to, duration: BEAT * 1.5, ease: 'heavy' }, 0)
    .to(el, { y: '-6cqh', duration: BEAT * 0.75, ease: 'power2.out' }, 0)
    .to(el, { y: 0, duration: BEAT * 0.75, ease: 'power2.in' }, BEAT * 0.75)
    .to(el, { scaleX: 1.15, scaleY: 0.87, duration: 0.08, ease: 'power2.out' }, BEAT * 1.5)
    .to(el, { scaleX: 1, scaleY: 1, duration: 0.45, ease: 'punch' }, BEAT * 1.5 + 0.08);
}

function flash(color) {
  gsap.fromTo('#flash', { autoAlpha: 0.85, backgroundColor: color }, { autoAlpha: 0, duration: 0.07, ease: 'none' });
}

function tileBurst(color) {
  gsap.set(grid.cells, { backgroundColor: color });
  const from = Math.floor(grid.rows / 2) * grid.cols + Math.floor(grid.cols / 2);
  const stagger = { grid: [grid.rows, grid.cols], from, amount: 0.2 };
  gsap
    .timeline()
    .fromTo(grid.cells, { scale: 0 }, { scale: 1.14, duration: 0.18, ease: 'whip', stagger })
    .add(() => flash(C.cream))
    .to(grid.cells, { scale: 0, duration: 0.3, ease: 'land', stagger: { ...stagger, amount: 0.28 } });
  music.fx('whoosh');
}

/* ------------------------------------------------------------------ */
/* Story player                                                        */
/* ------------------------------------------------------------------ */
const player = {
  slides: [], index: -1, el: null, tl: null, drift: null,
  slideStart: 0, slideEnd: Infinity, paused: false, busy: false, raf: 0, data: null, other: false,
};

const ctl = {
  answered(stay = false) {
    $('#stage').classList.toggle('interactive-on', !!stay);
    // Give the answer a moment, then move on at the next bar line.
    player.slideEnd = stay || HOLD ? Infinity : nextGrid(clock.now() + 2.6, BAR);
  },
};

function mount(i, downbeat) {
  const s = player.slides[i];
  liftSubject();
  if (player.el) {
    player.tl?.kill();
    player.drift?.kill();
    player.el.remove();
  }
  const el = document.createElement('section');
  el.className = `slide${s.anchor ? ' anchor' : ''}`;
  el.dataset.id = s.id;
  el.style.setProperty('--bg', s.theme.bg);
  el.style.setProperty('--fg', s.theme.fg);
  el.style.setProperty('--accent', s.theme.accent);
  el.innerHTML = s.html;
  $('#slides').appendChild(el);
  player.el = el;
  player.index = i;

  // Content starts as the tiles clear; the reveal is the first beat of the entrance.
  const tl = gsap.timeline({ delay: 0.08 });
  gsap.set(el.querySelectorAll('[data-m]'), { autoAlpha: 0 });
  animateIn(el, tl, t('locale'));
  el.querySelectorAll('[data-cells]').forEach((c) => {
    tl.fromTo(c.children, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'punch', stagger: 0.04 }, parseFloat(c.dataset.at || 0));
  });
  const hold = (s.bars === Infinity ? 8 : s.bars * BAR) + 1;
  el.querySelectorAll('[data-bgword]').forEach((w) => {
    tl.fromTo(w, { autoAlpha: 0, xPercent: 4 }, { autoAlpha: Number(w.dataset.alpha || 0.45), xPercent: 0, duration: 0.6, ease: 'land' }, 0);
    tl.to(w, { xPercent: -12, duration: hold, ease: 'none' }, 0.6);
  });
  s.anim?.(el, tl);
  player.tl = tl;
  const content = el.querySelector('.content');
  if (content && !s.interactive) player.drift = cameraDrift(content, hold);

  $('#stage').style.setProperty('--slide-fg', s.theme.fg);
  $('#stage').classList.toggle('interactive-on', !!s.interactive);
  player.slideStart = downbeat;
  player.slideEnd = s.interactive || HOLD ? Infinity : downbeat + s.bars * BAR;
  s.enter?.(el, ctl);

  document.querySelectorAll('#progress > div').forEach((b, k) => {
    b.classList.toggle('done', k < i);
    b.querySelector('i').style.width = k < i ? '100%' : '0';
  });
}

/** Changes slide so that the full cover lands exactly on `downbeat` (clock seconds). */
function go(i, { downbeat = null, instant = false } = {}) {
  if (player.busy || !player.slides.length) return;
  i = Math.max(0, Math.min(player.slides.length - 1, i));
  if (i === player.index && !instant) return;
  if (player.paused) setPaused(false);
  const next = player.slides[i];
  const now = clock.now();
  if (instant || player.index < 0) {
    gsap.set('#subject', subjectProps(next));
    mount(i, now);
    parkSubject();
    return;
  }
  // Manual taps snap to the next half-beat.
  const db = downbeat ?? nextGrid(now + BEAT / 2 + 0.02, BEAT / 2);
  const coverAt = Math.max(0, db - BEAT / 2 - now);
  player.busy = true;
  const from = subjectOrigin();
  const stagger = { grid: [grid.rows, grid.cols], from, amount: 0.09 };
  gsap
    .timeline({ delay: coverAt, onComplete: () => (player.busy = false) })
    .add(() => {
      gsap.set(grid.cells, { backgroundColor: next.theme.bg });
      music.fx('whoosh');
    }, 0)
    .add(moveSubject(next), 0)
    .fromTo(grid.cells, { scale: 0, borderRadius: '50%' }, { scale: 1.14, borderRadius: '18%', duration: BEAT / 2 - 0.09, ease: 'whip', stagger }, 0)
    .add(() => {
      mount(i, db);
      flash(next.subject.c || next.theme.accent);
    }, BEAT / 2)
    .to(grid.cells, { scale: 0, duration: 0.2, ease: 'land', stagger: { ...stagger, amount: 0.18 } }, BEAT / 2 + 0.035);
}

function loop() {
  player.raf = requestAnimationFrame(loop);
  const s = player.slides[player.index];
  const now = clock.now();
  if (!s) return;
  const span = player.slideEnd - player.slideStart;
  const p = Number.isFinite(span) ? Math.min(1, Math.max(0, (now - player.slideStart) / span)) : 0;
  const bar = document.querySelectorAll('#progress > div')[player.index];
  if (bar) bar.querySelector('i').style.width = `${p * 100}%`;
  // Start covering half a beat early so the swap hits the bar line.
  if (!player.busy && !player.paused && now >= player.slideEnd - BEAT / 2 && player.index < player.slides.length - 1) {
    go(player.index + 1, { downbeat: player.slideEnd });
  }
}

function setPaused(v) {
  player.paused = v;
  $('#story').classList.toggle('paused', v);
  if (v) clock.pause();
  else clock.resume();
  // Only the slide's own timelines pause; transitions keep running.
  player.tl?.paused(v);
  player.drift?.paused(v);
  document.querySelectorAll('.band span').forEach((e) => (e.style.animationPlayState = v ? 'paused' : ''));
  music.setPaused(v);
}

function setMuted(m) {
  music.setMuted(m);
  $('#story').classList.toggle('muted', m);
  try {
    localStorage.setItem('gw_muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
}

// Starts (or restarts) the music on the story's bar grid.
function startMusicOnGrid() {
  const now = clock.now();
  const nb = nextGrid(now + 0.06, BAR);
  music.start(nb - now, Math.round((nb - gridOrigin) / BAR));
}

function startStory(data) {
  player.data = data;
  player.other = REF_SHARE && (!me?.login || me.login.toLowerCase() !== data.user.login.toLowerCase());
  player.slides = buildSlides(data, { other: player.other });
  $('#slides').innerHTML = '';
  player.el = null;
  $('#progress').innerHTML = player.slides.map((_, i) => `<div data-i="${i}"><i></i></div>`).join('');
  $('#story-avatar').src = data.user.avatarUrl;
  $('#make-yours').hidden = !player.other;
  $('#make-yours').textContent = t('makeYours');
  $('#story-user').textContent = `@${data.user.login}`;
  player.index = -1;
  player.busy = false;
  showScreen('story');
  buildTiles();
  setPaused(false);
  gridOrigin = clock.now() + 0.08;
  go(0, { instant: true });
  player.slideStart = gridOrigin;
  player.slideEnd = HOLD ? Infinity : gridOrigin + player.slides[0].bars * BAR;
  music.start(0.08, 0);
  $('#story').classList.toggle('muted', music.muted || !music.ready);
  cancelAnimationFrame(player.raf);
  player.raf = requestAnimationFrame(loop);
}

function stopStory() {
  cancelAnimationFrame(player.raf);
  player.tl?.kill();
  player.drift?.kill();
  player.index = -1;
  music.stop();
  music.setPaused(true);
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */
function bindStoryControls() {
  let holdTimer = 0;
  let held = false;
  const bindTap = (btn, dir) => {
    btn.addEventListener('pointerdown', () => {
      held = false;
      holdTimer = setTimeout(() => {
        held = true;
        setPaused(true);
      }, 260);
    });
    btn.addEventListener('pointerup', () => {
      clearTimeout(holdTimer);
      if (held) setPaused(false);
    });
    btn.addEventListener('pointerleave', () => {
      clearTimeout(holdTimer);
      if (held) setPaused(false);
      held = false;
    });
    btn.addEventListener('click', () => {
      if (held) {
        held = false;
        return;
      }
      go(player.index + dir);
    });
  };
  bindTap($('#tap-left'), -1);
  bindTap($('#tap-right'), 1);

  let sx = 0;
  let sy = 0;
  const stage = $('#stage');
  stage.addEventListener('touchstart', (e) => {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (e.target.closest?.('[data-carousel]')) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(player.index + (dx < 0 ? 1 : -1));
  });

  $('#progress').addEventListener('click', (e) => {
    const seg = e.target.closest('[data-i]');
    if (seg) go(Number(seg.dataset.i));
  });
  $('#pause-btn').addEventListener('click', () => setPaused(!player.paused));
  $('#sound-btn').addEventListener('click', () => {
    if (!music.ready) {
      music.ensure();
      startMusicOnGrid();
      setMuted(false);
      return;
    }
    setMuted(!music.muted);
  });
  $('#close-btn').addEventListener('click', goHome);
  $('#make-yours').addEventListener('click', (e) => {
    e.preventDefault();
    goHome();
    $('#user-input').focus();
  });
  $('#save-close').addEventListener('click', () => ($('#save-sheet').hidden = true));

  document.addEventListener('keydown', (e) => {
    if ($('#story').hidden || $('#vs-dialog').open) return;
    const onPicker = player.slides[player.index]?.id === 'summary' && picker.el?.isConnected;
    if (onPicker && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) picker.goTo(picker.index + (e.key === 'ArrowRight' ? 1 : -1));
    else if (e.key === 'ArrowRight') go(player.index + 1);
    else if (e.key === 'ArrowLeft') go(player.index - 1);
    else if (e.key === ' ') {
      e.preventDefault();
      setPaused(!player.paused);
    } else if (e.key === 'Escape') goHome();
    else if (e.key === 'm') setMuted(!music.muted);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !$('#story').hidden) setPaused(true);
  });
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => !$('#story').hidden && buildTiles(), 150);
  });
}

/* ------------------------------------------------------------------ */
/* Screens, fetching, landing                                          */
/* ------------------------------------------------------------------ */
function showScreen(name) {
  for (const id of ['landing', 'loading', 'story', 'connect']) $(`#${id}`).hidden = id !== name;
}

function goHome() {
  stopStory();
  showScreen('landing');
  history.replaceState(null, '', location.pathname);
  landingIntro();
}

let loadingTimer = 0;
let loadingLoop = null;
function startLoading() {
  showScreen('loading');
  const msgs = t('loading');
  let i = 0;
  const el = $('#loading-text');
  el.textContent = msgs[0];
  const host = $('#loading-grid');
  host.innerHTML = '<i></i>'.repeat(28);
  clearInterval(loadingTimer);
  loadingTimer = setInterval(() => {
    el.textContent = msgs[++i % msgs.length];
    gsap.fromTo(el, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'land' });
  }, 1100);
  loadingLoop?.kill();
  // Cells cycle through contribution levels on the half-beat.
  loadingLoop = gsap.to({}, {
    duration: BEAT / 2, repeat: -1,
    onRepeat: () => host.querySelectorAll('i').forEach((c) => (c.className = Math.random() < 0.35 ? `l${1 + Math.floor(Math.random() * 4)}` : '')),
  });
}
function stopLoading() {
  clearInterval(loadingTimer);
  loadingLoop?.kill();
}

const params = new URLSearchParams(location.search);
const yearParam = params.get('year');
// ?hold=1 keeps every slide on screen until you tap (handy for reviewing motion).
const HOLD = params.has('hold');
// Visitors who arrive from someone else's share link.
const REF_SHARE = params.get('ref') === 'share';
// Battle invites: /b/<code> → /?b=<code>
const BATTLE = params.get('b');

async function fetchWrapped(user) {
  const q = new URLSearchParams({ user });
  if (yearParam) q.set('year', yearParam);
  // Private data is opt-in per request, so public responses stay cacheable.
  if (me?.login && me.login.toLowerCase() === user.toLowerCase()) q.set('self', '1');
  const r = await fetch(`/api/wrapped?${q}`, { credentials: 'same-origin' });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'default'), { code: data.error || 'default' });
  return data;
}

// Right after the username: offer to connect private repos if most work is private.
function showConnect(data) {
  showScreen('connect');
  $('#connect-avatar').src = data.user.avatarUrl;
  $('#connect-share').innerHTML = t('connectShare', Math.round(data.privateShare * 100));
  $('#connect-go').textContent = t('connectGo');
  $('#connect-go').href = `/api/auth/login?private=1&return=${encodeURIComponent(`/?u=${data.user.login}`)}`;
  $('#connect-list').innerHTML = [...t('connectReads').map((x) => `<li class="yes">✓ ${esc(x)}</li>`), ...t('connectNever').map((x) => `<li class="no">✕ ${esc(x)}</li>`)].join('');
  $('#connect-skip').textContent = t('connectSkip');
  $('#inapp-tip').hidden = !IN_APP;
  $('#connect-skip').onclick = () => startStory(data);
  gsap.fromTo('.connect-inner > *', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'land', stagger: (i) => react(i) });
}

async function openWrapped(user, { ref = false, fromForm = false } = {}) {
  $('#form-error').textContent = '';
  let muted = false;
  try {
    muted = localStorage.getItem('gw_muted') === '1';
  } catch {
    /* ignore */
  }
  music.ensure();
  music.setMuted(muted);
  startLoading();
  try {
    await meReady;
    const [data] = await Promise.all([fetchWrapped(user), new Promise((r) => setTimeout(r, 1600))]);
    stopLoading();
    const u = new URL(location.href);
    u.searchParams.set('u', data.user.login);
    if (!ref) u.searchParams.delete('ref');
    history.replaceState(null, '', u);
    const self = me?.login && me.login.toLowerCase() === data.user.login.toLowerCase();
    if (fromForm && !self && me?.privateConnect && data.privateShare >= 0.15) showConnect(data);
    else startStory(data);
  } catch (e) {
    stopLoading();
    showScreen('landing');
    landingIntro();
    const errs = t('errors');
    $('#form-error').textContent = errs[e.code] || errs.default;
  }
}

const DIGITS = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};
const HERO = { cols: 21, rows: 7 };
function buildHeroGrid() {
  const y = String(yearParam || new Date().getFullYear()).slice(0, 4);
  const on = new Set();
  [...y].forEach((ch, k) => {
    (DIGITS[ch] || DIGITS[0]).forEach((line, r) => [...line].forEach((b, c) => b === '1' && on.add(`${r + 1},${k * 5 + c + 1}`)));
  });
  const host = $('#hero-grid');
  host.style.gridTemplateColumns = `repeat(${HERO.cols}, 1fr)`;
  let html = '';
  for (let r = 0; r < HERO.rows; r++) {
    for (let c = 0; c < HERO.cols; c++) {
      const lit = on.has(`${r},${c}`);
      const lv = lit ? 4 : Math.random() < 0.22 ? 1 + Math.floor(Math.random() * 2) : 0;
      html += `<i class="l${lv}${lit ? ' lit' : ''}"></i>`;
    }
  }
  host.innerHTML = html;
}

let heroLoop = null;
function landingIntro() {
  buildHeroGrid();
  heroLoop?.kill();
  const tl = gsap.timeline();
  tl.fromTo('#hero-grid i', { scale: 0 }, { scale: 1, duration: 0.4, ease: 'punch', stagger: { grid: [HERO.rows, HERO.cols], from: 'start', amount: 0.9 } }, 0.1);
  tl.fromTo('.landing-inner > :not(#hero-grid)', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'land', stagger: (i) => react(i) * 1.4 }, 0.5);
  heroLoop = gsap.to({}, {
    duration: 0.22, repeat: -1,
    onRepeat: () => {
      const unlit = document.querySelectorAll('#hero-grid i:not(.lit)');
      const c = unlit[Math.floor(Math.random() * unlit.length)];
      if (!c) return;
      c.className = ['l0', 'l1', 'l2'][Math.floor(Math.random() * 3)];
      gsap.fromTo(c, { scale: 0.4 }, { scale: 1, duration: 0.4, ease: 'punch' });
    },
  });
}

function applyI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $('#user-input').placeholder = t('placeholder');
  document.querySelectorAll('.lang-switch button').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  const y = yearParam || new Date().getFullYear();
  document.querySelectorAll('.year-now').forEach((e) => (e.textContent = y));
  const words = `CODER WRAPPED ${y} ■ COMMITS ■ STREAKS ■ LANGUAGES ■ CLUBS ■ `.repeat(6);
  document.querySelectorAll('.marquee span').forEach((e) => (e.textContent = words + words));
  if (me?.login) $('#me-label').textContent = t('signedAs', me.login);
}

let me = null;
let meReady = Promise.resolve();
async function loadMe() {
  try {
    me = await (await fetch('/api/me', { credentials: 'same-origin' })).json();
  } catch {
    me = null;
  }
  if (!me) return;
  try {
    const pool = await (await fetch('/api/pool', { credentials: 'same-origin' })).json();
    me.poolEnabled = typeof pool.size === 'number';
    me.poolMember = !!pool.member;
  } catch {
    me.poolEnabled = false;
  }
  $('#auth-box').hidden = !me.oauthEnabled || !!me.login;
  if (me.login) {
    $('#me-box').hidden = false;
    $('#me-avatar').src = me.avatarUrl || '';
    $('#me-label').textContent = t('signedAs', me.login);
    $('#me-go').onclick = () => openWrapped(me.login);
  }
}

/* ------------------------------------------------------------------ */
/* Summary actions & battle                                            */
/* ------------------------------------------------------------------ */
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2400);
}

async function cardBlob(d) {
  const canvas = await renderCard(d, { t, fmtNum, theme: CLUB_THEME[d.club.key], icon: CLUB_ICONS[d.club.key], colors: C });
  return new Promise((r) => canvas.toBlob(r, 'image/png'));
}

function saveBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// What leaves the device: private repo names are masked unless the owner opts in.
function shareSafe(d) {
  if (!d.privateIncluded || $('[data-private-names]')?.checked) return d;
  const c = structuredClone(d);
  let n = 0;
  const masks = new Map();
  const mask = (full, isPrivate) => {
    if (!isPrivate) return null;
    if (!masks.has(full)) masks.set(full, t('privateRepo', ++n));
    return masks.get(full);
  };
  c.repos = c.repos.map((r) => (r.private ? { ...r, name: mask(r.nameWithOwner, true), nameWithOwner: mask(r.nameWithOwner, true) } : r));
  c.race = c.race.map((r) => {
    const repo = d.repos.find((x) => x.nameWithOwner === r.name);
    return repo?.private ? { ...r, name: mask(r.name, true) } : r;
  });
  for (const k of ['chaos', 'first']) {
    if (c.commitWords?.[k]?.private) c.commitWords[k] = null;
  }
  return c;
}

/* Share card picker: swipe through templates, share the one in the middle. */
const picker = { el: null, d: null, index: 0, blobs: new Map(), urls: [], gen: 0 };

function cardOpts(d) {
  return { t, fmtNum, theme: CLUB_THEME[d.club.key], icon: CLUB_ICONS[d.club.key], colors: C };
}

async function renderPicker() {
  const gen = ++picker.gen;
  picker.urls.forEach((u) => URL.revokeObjectURL(u));
  picker.urls = [];
  picker.blobs.clear();
  const safe = shareSafe(picker.d);
  const slots = [...picker.el.querySelectorAll('.share-slot')];
  for (const slot of slots) {
    const name = slot.dataset.tpl;
    const canvas = await renderTemplate(name, safe, cardOpts(safe));
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (gen !== picker.gen) return; // a newer render (e.g. privacy toggle) took over
    picker.blobs.set(name, blob);
    const url = URL.createObjectURL(blob);
    picker.urls.push(url);
    slot.innerHTML = `<img src="${url}" alt="${esc(name)}" draggable="false" />`;
    gsap.fromTo(slot.firstChild, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'land' });
  }
}

function setupCarousel(el, d) {
  picker.el = el;
  picker.d = d;
  picker.index = 0;
  const track = el.querySelector('[data-carousel]');
  const dots = [...el.querySelectorAll('[data-dot]')];
  const slots = [...track.children];
  const update = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    slots.forEach((s, i) => {
      if (Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid) < Math.abs(slots[best].offsetLeft + slots[best].offsetWidth / 2 - mid)) best = i;
    });
    picker.index = best;
    dots.forEach((b, i) => b.classList.toggle('on', i === best));
    slots.forEach((s, i) => s.classList.toggle('on', i === best));
  };
  const goTo = (i) => {
    const s = slots[Math.max(0, Math.min(slots.length - 1, i))];
    track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' });
  };
  track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  dots.forEach((b) => (b.onclick = () => goTo(Number(b.dataset.dot))));
  slots.forEach((s, i) => s.addEventListener('click', () => i !== picker.index && goTo(i)));
  picker.goTo = goTo;
  update();
  el.querySelector('[data-private-names]')?.addEventListener('change', renderPicker);
  renderPicker();
}

// The image the share buttons use: the card in the middle of the picker.
async function selectedBlob(d) {
  if (picker.d === d && picker.el?.isConnected) {
    const name = picker.el.querySelectorAll('.share-slot')[picker.index]?.dataset.tpl;
    if (name) {
      if (picker.blobs.has(name)) return picker.blobs.get(name);
      const safe = shareSafe(d);
      const canvas = await renderTemplate(name, safe, cardOpts(safe));
      return new Promise((r) => canvas.toBlob(r, 'image/png'));
    }
  }
  return cardBlob(shareSafe(d));
}

let saveUrl = '';
function openSaveSheet(blob, d) {
  URL.revokeObjectURL(saveUrl);
  saveUrl = URL.createObjectURL(blob);
  $('#save-img').src = saveUrl;
  $('#save-steps').innerHTML = t('saveSteps').map((x) => `<li>${esc(x)}</li>`).join('');
  $('#save-tip').hidden = !IN_APP;
  $('#save-link').onclick = async () => {
    const url = shareLink(d);
    try {
      await navigator.clipboard.writeText(url);
      toast(t('copied'));
    } catch {
      prompt(t('copyLink'), url);
    }
  };
  $('#save-sheet').hidden = false;
  gsap.fromTo('.save-inner', { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'land' });
}

function shareLink(d) {
  return `${location.origin}/u/${encodeURIComponent(d.user.login)}`;
}

function shareText(d) {
  return `${t('shareText2', d.year, t('clubs')[d.club.key][0], t('roleLabel', d.club.key, d.club.role).replace(/^★+\s*/, ''), fmtNum(d.totals.contributions), d.days.longestStreak.length)} #CoderWrapped`;
}

async function summaryAction(act, d, btn) {
  const url = shareLink(d);
  const safe = shareSafe(d);
  if (act === 'story') {
    btn.disabled = true;
    try {
      const blob = await selectedBlob(d);
      const file = new File([blob], `coder-wrapped-${d.year}.png`, { type: 'image/png' });
      // Safari / Chrome: share sheet → Instagram → Story. In-app browsers: save manually.
      if (!IN_APP && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if (e?.name === 'AbortError') return;
        }
      }
      openSaveSheet(blob, d);
    } finally {
      btn.disabled = false;
    }
  } else if (act === 'download') {
    btn.disabled = true;
    try {
      const blob = await selectedBlob(d);
      if (IN_APP) openSaveSheet(blob, d);
      else saveBlob(blob, `coder-wrapped-${d.year}-${d.user.login}.png`);
    } finally {
      btn.disabled = false;
    }
  } else if (act === 'video') {
    const label = btn.textContent;
    btn.disabled = true;
    try {
      const { renderReel } = await import('./reel.js');
      const blob = await renderReel(safe, {
        t, fmtNum, theme: CLUB_THEME[d.club.key], icon: CLUB_ICONS[d.club.key], colors: C, shareHost: `${location.host}/u/${d.user.login}`,
        onProgress: (p) => (btn.textContent = btn.classList.contains('icon-pill') ? `${Math.round(p * 100)}%` : `${t('rendering')} ${Math.round(p * 100)}%`),
      });
      saveBlob(blob, `coder-wrapped-${d.year}-${d.user.login}.mp4`);
    } catch (e) {
      console.error(e);
      toast(t('videoFailed'));
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  } else if (act === 'share') {
    const text = shareText(d);
    try {
      const blob = await selectedBlob(d);
      const file = new File([blob], `coder-wrapped-${d.year}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url });
        return;
      }
      if (navigator.share) {
        await navigator.share({ text, url });
        return;
      }
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast(t('copied'));
    } catch {
      prompt(t('copyLink'), url);
    }
  } else if (act === 'pool') {
    btn.disabled = true;
    try {
      const r = await fetch('/api/pool', { method: me.poolMember ? 'DELETE' : 'POST', credentials: 'same-origin' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      me.poolMember = j.member;
      btn.textContent = j.member ? `✓ ${t('poolLeave')}` : `＋ ${t('poolJoin')}`;
      toast(j.member ? t('poolJoined') : t('poolLeft'));
    } catch {
      toast(t('errors').default);
    } finally {
      btn.disabled = false;
    }
  } else if (act === 'badge') {
    const md = `[![Coder Wrapped](${location.origin}/api/badge?u=${encodeURIComponent(d.user.login)})](${url})`;
    try {
      await navigator.clipboard.writeText(md);
      toast(t('badgeCopied'));
    } catch {
      prompt(t('badge'), md);
    }
  } else if (act === 'mine') {
    goHome();
    if (me?.login) openWrapped(me.login);
    else $('#user-input').focus();
  } else if (act === 'vs') {
    openInvite(d);
  } else if (act === 'replay') {
    go(0);
  } else if (act === 'new') {
    goHome();
    $('#user-input').value = '';
    $('#user-input').focus();
  }
}

/* ------------------------------------------------------------------ */
/* Battles: invite → the other person signs in and accepts → result    */
/* ------------------------------------------------------------------ */
async function battleApi(path, opts = {}) {
  const r = await fetch(`/api/battle${path}`, { credentials: 'same-origin', ...opts });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'default'), { code: j.error || 'default' });
  return j;
}

function vsOpen(sub, html) {
  $('#vs-sub').textContent = sub || '';
  $('#vs-body').innerHTML = html;
  $('#vs-error').textContent = '';
  if (!$('#vs-dialog').open) $('#vs-dialog').showModal();
  gsap.fromTo('#vs-body > *', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'land', stagger: (i) => react(i) });
}

function vsError(e) {
  const map = t('battleErrors');
  $('#vs-error').textContent = map[e.code] || t('errors').default;
}

const inviteUrl = (code) => `${location.origin}/b/${code}`;

async function shareInvite(code) {
  const url = inviteUrl(code);
  const text = t('inviteText');
  try {
    if (!IN_APP && navigator.share) return await navigator.share({ text, url });
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    toast(t('copied'));
  } catch {
    prompt(t('copyLink'), url);
  }
}

function inviteHtml(code) {
  return `
    <div class="invite-link mono">${esc(inviteUrl(code).replace(/^https?:\/\//, ''))}</div>
    <button class="btn btn-primary" type="button" data-vs="share">↗ ${t('inviteShare')}</button>
    <p class="vs-note">${t('inviteNote')}</p>
    <button class="btn btn-ghost-dark" type="button" data-vs="cancel">${t('inviteCancel')}</button>`;
}

function bindInvite(code) {
  $('#vs-body [data-vs="share"]').onclick = () => shareInvite(code);
  $('#vs-body [data-vs="cancel"]').onclick = async () => {
    try {
      await battleApi(`?code=${code}`, { method: 'DELETE' });
      vsOpen('', `<p class="vs-note">${t('battleDeleted')}</p>`);
    } catch (e) {
      vsError(e);
    }
  };
}

// From the summary: create an invite link. Requires signing in as yourself.
async function openInvite(d) {
  const self = me?.login && me.login.toLowerCase() === d.user.login.toLowerCase();
  if (!me?.login || !self) {
    const ret = encodeURIComponent(`/?u=${d.user.login}`);
    return vsOpen(t('inviteWhy'), me?.oauthEnabled
      ? `<a class="btn btn-primary" href="/api/auth/login?return=${ret}">${t('inviteSignIn')}</a>`
      : `<p class="vs-note">${t('battleErrors').battle_disabled}</p>`);
  }
  vsOpen(t('inviteWhy'), '<div class="loader-shapes" style="justify-content:center;margin:20px 0"><i></i><i></i><i></i></div>');
  try {
    const { code } = await battleApi(`?year=${d.year}`, { method: 'POST' });
    vsOpen(t('inviteReady'), inviteHtml(code));
    bindInvite(code);
  } catch (e) {
    vsError(e);
  }
}

// From an invite link: accept (after signing in) or show the result.
async function openBattle(code) {
  vsOpen('', '<div class="loader-shapes" style="justify-content:center;margin:20px 0"><i></i><i></i><i></i></div>');
  try {
    await meReady;
    const b = await battleApi(`?code=${encodeURIComponent(code)}`);
    if (b.status === 'accepted') return renderBattle(code, b.result, b.isInviter || b.isInvitee);
    if (b.isInviter) {
      vsOpen(t('inviteReady'), inviteHtml(code));
      return bindInvite(code);
    }
    const who = `<div class="inviter"><img src="${esc(b.from.avatarUrl)}" alt="" /><b>@${esc(b.from.login)}</b></div>`;
    if (!me?.login) {
      return vsOpen(t('invitedBy', b.from.login), `${who}<p class="vs-note">${t('acceptNote')}</p>
        <a class="btn btn-primary" href="/api/auth/login?return=${encodeURIComponent(`/?b=${code}`)}">${t('acceptSignIn')}</a>
        ${IN_APP ? `<p class="vs-note">${t('inAppTip')}</p>` : ''}`);
    }
    vsOpen(t('invitedBy', b.from.login), `${who}<p class="vs-note">${t('acceptNote')}</p>
      <button class="btn btn-primary" type="button" data-vs="accept">⚔ ${t('accept', me.login)}</button>`);
    $('#vs-body [data-vs="accept"]').onclick = async (ev) => {
      ev.target.disabled = true;
      try {
        const r = await battleApi(`?code=${encodeURIComponent(code)}&accept=1`, { method: 'POST' });
        renderBattle(code, r.result, true);
      } catch (e) {
        ev.target.disabled = false;
        vsError(e);
      }
    };
  } catch (e) {
    vsOpen('', '');
    vsError(e);
  }
}

function renderBattle(code, r, participant) {
  const body = r.rows
    .map(([k, va, vb]) => `<tr><td>${t('vsRows')[k]}</td><td class="${va > vb ? 'win' : ''}">${fmtNum(va)}</td><td class="${vb > va ? 'win' : ''}">${fmtNum(vb)}</td></tr>`)
    .join('');
  const winner = r.sa === r.sb ? t('vsTie') : t('vsWins', r.sa > r.sb ? r.a.login : r.b.login);
  vsOpen(t('battleAgreed'), `
    <table class="vs-table">
      <thead><tr><th></th>
        <th><img src="${esc(r.a.avatarUrl)}" alt="" />@${esc(r.a.login)}</th>
        <th><img src="${esc(r.b.avatarUrl)}" alt="" />@${esc(r.b.login)}</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
    <div class="vs-banner">${esc(winner)} ${r.sa}–${r.sb}</div>
    <button class="btn btn-primary vs-share" type="button" data-vs="card">↗ ${t('vsShare')}</button>
    ${participant ? `<button class="btn btn-ghost-dark" type="button" data-vs="cancel">${t('battleDelete')}</button>` : `<a class="btn btn-ghost-dark" href="/">${t('seeYours')}</a>`}`);
  $('#vs-body [data-vs="card"]').onclick = () => shareBattle(code, r);
  const del = $('#vs-body [data-vs="cancel"]');
  if (del) {
    del.onclick = async () => {
      try {
        await battleApi(`?code=${code}`, { method: 'DELETE' });
        vsOpen('', `<p class="vs-note">${t('battleDeleted')}</p>`);
      } catch (e) {
        vsError(e);
      }
    };
  }
  gsap.fromTo('.vs-banner', { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'punch', delay: 0.5 });
}

async function battleBlob(r) {
  await document.fonts.ready;
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const F = (w, s, fam = 'Bricolage Grotesque') => `${w} ${s}px "${fam}", system-ui, sans-serif`;
  g.fillStyle = C.ink;
  g.fillRect(0, 0, W, H);
  g.fillStyle = C.lime;
  g.font = F(700, 30, 'JetBrains Mono');
  g.fillText(`CODER WRAPPED ${r.year} · BATTLE`, 70, 100);
  const load = (src) => new Promise((res) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
  const [ia, ib] = await Promise.all([load(r.a.avatarUrl), load(r.b.avatarUrl)]);
  const face = (img, x, login, win) => {
    g.save();
    g.beginPath();
    g.roundRect(x - 110, 170, 220, 220, 48);
    g.fillStyle = win ? C.lime : C.cream;
    g.fill();
    g.clip();
    if (img) g.drawImage(img, x - 100, 180, 200, 200);
    g.restore();
    g.fillStyle = C.cream;
    g.textAlign = 'center';
    g.font = F(800, 44);
    g.fillText(`@${login}`, x, 450, 400);
  };
  face(ia, 270, r.a.login, r.sa > r.sb);
  face(ib, W - 270, r.b.login, r.sb > r.sa);
  g.fillStyle = C.pink;
  g.font = F(800, 120);
  g.fillText('VS', W / 2, 330);
  r.rows.forEach(([k, va, vb], i) => {
    const y = 560 + i * 100;
    g.fillStyle = 'rgba(243,238,227,.08)';
    g.beginPath();
    g.roundRect(70, y - 60, W - 140, 84, 20);
    g.fill();
    g.font = F(600, 30, 'JetBrains Mono');
    g.fillStyle = 'rgba(243,238,227,.7)';
    g.fillText(t('vsRows')[k].toUpperCase(), W / 2, y - 6);
    g.font = F(800, 50);
    g.fillStyle = va > vb ? C.lime : 'rgba(243,238,227,.55)';
    g.fillText(fmtNum(va), 250, y);
    g.fillStyle = vb > va ? C.lime : 'rgba(243,238,227,.55)';
    g.fillText(fmtNum(vb), W - 250, y);
  });
  const w = r.sa === r.sb ? null : r.sa > r.sb ? r.a.login : r.b.login;
  g.fillStyle = C.lime;
  g.beginPath();
  g.roundRect(70, 1170, W - 140, 110, 28);
  g.fill();
  g.fillStyle = C.ink;
  g.font = F(800, 56);
  g.fillText(`${w ? t('vsWins', w) : t('vsTie')}  ${r.sa}–${r.sb}`, W / 2, 1243);
  g.textAlign = 'left';
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

async function shareBattle(code, r) {
  const w = r.sa >= r.sb ? r.a.login : r.b.login;
  const url = inviteUrl(code);
  const text = `${t('vsShareText', r.a.login, r.b.login, w)} #CoderWrapped`;
  const blob = await battleBlob(r);
  const file = new File([blob], `coder-wrapped-${r.a.login}-vs-${r.b.login}.png`, { type: 'image/png' });
  if (!IN_APP && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file], text, url });
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  $('#vs-dialog').close();
  openSaveSheet(blob, { user: { login: r.a.login } });
  $('#save-link').onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t('copied'));
    } catch {
      prompt(t('copyLink'), url);
    }
  };
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
function boot() {
  applyI18n();
  bindStoryControls();
  document.querySelectorAll('.lang-switch button').forEach((b) =>
    b.addEventListener('click', () => {
      setLang(b.dataset.lang);
      applyI18n();
    })
  );
  $('#user-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#user-input').value.trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').split('/')[0];
    if (v) openWrapped(v, { fromForm: true });
  });
  document.querySelectorAll('[data-example]').forEach((b) =>
    b.addEventListener('click', () => {
      $('#user-input').value = b.dataset.example;
      openWrapped(b.dataset.example);
    })
  );
  $('#vs-dialog').addEventListener('close', () => {
    if (player.index >= 0) setPaused(false);
  });

  meReady = loadMe();
  if (params.get('auth') === 'failed') $('#form-error').textContent = t('errors').default;
  const u = params.get('u');
  if (BATTLE) {
    landingIntro();
    openBattle(BATTLE);
  } else if (u) {
    $('#user-input').value = u;
    openWrapped(u, { ref: REF_SHARE });
  } else {
    landingIntro();
  }
}
boot();
