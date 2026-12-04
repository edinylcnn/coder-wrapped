// Motion system. Principles borrowed from motion-kit (github.com/hughminhphan/motion-kit):
//  - a named curve per move instead of one preset everywhere
//  - duration from distance and weight
//  - one element leads, the rest react at uneven offsets
//  - most text cuts on; titles slam or settle their tracking
//  - holds stay alive (slow camera drift)

export const gsap = window.gsap;
gsap.registerPlugin(window.CustomEase);
const CE = window.CustomEase;

CE.create('land', '0.16,1,0.3,1'); // fast in, long soft settle
CE.create('whip', '0.75,0,0.15,1'); // hard accelerate + brake (camera whip)
CE.create('heavy', '0.55,0,0.1,1'); // big, weighty objects
CE.create('punch', 'M0,0 C0.1,0 0.15,1.18 0.4,1.12 0.6,1.06 0.75,1 1,1'); // overshoot then settle

// Uneven reaction offsets (frames at 60fps), so groups read as cause and effect.
export const REACT = [0, 4, 9, 15, 22, 30, 39, 49, 60, 72].map((f) => f / 60);
export const react = (i) => REACT[Math.min(i, REACT.length - 1)];

// Duration from travel distance (in cqw) and weight (1 = light, 3 = heavy).
export const dur = (dist, weight = 1) => Math.min(1.4, 0.28 + Math.sqrt(Math.abs(dist)) * 0.06 * weight);

/** Wraps every char in .c inside a masked .w per word. Keeps inline tags. */
export function splitChars(el) {
  if (el._chars) return el._chars;
  const chars = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const part of child.textContent.split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
            continue;
          }
          const w = document.createElement('span');
          w.className = 'w';
          for (const ch of part) {
            const c = document.createElement('span');
            c.className = 'c';
            c.textContent = ch;
            w.appendChild(c);
            chars.push(c);
          }
          frag.appendChild(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1) {
        walk(child);
      }
    }
  };
  walk(el);
  el._chars = chars;
  return chars;
}

function fmt(n, locale) {
  return new Intl.NumberFormat(locale).format(n);
}

/**
 * Builds entrance animation for every [data-m] element inside a slide.
 * data-m: slam | track | cut | type | line | pop | wipe | drop | scale
 * data-at: start time in seconds.
 */
export function animateIn(root, tl, locale) {
  root.querySelectorAll('[data-m]').forEach((el) => {
    const at = parseFloat(el.dataset.at || '0');
    const m = el.dataset.m;
    if (m === 'slam') {
      const chars = splitChars(el);
      gsap.set(el, { autoAlpha: 1 });
      tl.fromTo(chars, { yPercent: 115, rotate: 6 }, {
        yPercent: 0, rotate: 0, duration: 0.7, ease: 'land',
        stagger: (i) => i * 0.022 + (i % 3) * 0.006,
      }, at);
    } else if (m === 'track') {
      // Settle from wide to tight. scaleX instead of letter-spacing: no reflow per frame.
      tl.fromTo(el, { autoAlpha: 0, scaleX: 1.6 }, { autoAlpha: 1, scaleX: 1, duration: 0.9, ease: 'land' }, at);
    } else if (m === 'cut') {
      tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, at);
    } else if (m === 'type') {
      const chars = splitChars(el);
      gsap.set(el, { autoAlpha: 1 });
      tl.fromTo(chars, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, stagger: 0.028 }, at);
    } else if (m === 'line') {
      tl.fromTo(el, { autoAlpha: 0, y: '0.6em', clipPath: 'inset(0 0 100% 0)' }, {
        autoAlpha: 1, y: 0, clipPath: 'inset(0 0 -20% 0)', duration: 0.65, ease: 'land',
      }, at);
    } else if (m === 'pop') {
      tl.fromTo(el, { autoAlpha: 0, scale: 0.2, rotate: -12 }, {
        autoAlpha: 1, scale: 1, rotate: 0, duration: 0.7, ease: 'punch',
      }, at);
    } else if (m === 'hero') {
      // Big numbers rise out of a mask while they roll; the punch lands with the roll.
      gsap.set(el, { autoAlpha: 1 });
      const inner = el.firstElementChild;
      tl.fromTo(inner, { yPercent: 105 }, { yPercent: 0, duration: 0.7, ease: 'heavy' }, at);
    } else if (m === 'wipe') {
      tl.fromTo(el, { autoAlpha: 1, clipPath: 'inset(0 100% 0 0)' }, {
        clipPath: 'inset(0 0% 0 0)', duration: 0.8, ease: 'whip',
      }, at);
    } else if (m === 'drop') {
      tl.fromTo(el, { autoAlpha: 0, y: '-30cqh', rotate: -18 }, {
        autoAlpha: 1, y: 0, rotate: 0, duration: 0.8, ease: 'punch',
      }, at);
    } else if (m === 'scale') {
      tl.fromTo(el, { autoAlpha: 0, scale: 1.6 }, { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'heavy' }, at);
    }
  });

  // Number rolls: fast start, long settle, a punch when they land.
  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    const at = parseFloat(el.dataset.cat || el.closest('[data-at]')?.dataset.at || '0') + 0.15;
    const o = { v: 0 };
    el.textContent = fmt(0, locale);
    const d = Math.min(1.2, 0.6 + Math.log10(target + 1) * 0.15);
    tl.to(o, {
      v: target, duration: d, ease: 'power4.out',
      onUpdate: () => (el.textContent = fmt(Math.round(o.v), locale)),
    }, at);
    tl.fromTo(el, { scale: 1 }, { scale: 1.05, duration: 0.1, yoyo: true, repeat: 1, ease: 'power2.out', transformOrigin: '0% 80%' }, at + d * 0.8);
  });
}

/** Keeps a hold alive: slow push-in and drift. */
export function cameraDrift(el, seconds) {
  // y only: scaling text shimmers on mid-range phones.
  return gsap.fromTo(el, { y: 0 }, { y: '-1.5cqh', duration: seconds, ease: 'none' });
}

/** Font size (cqw) so a hero number of n characters fills the width without overflowing. */
export function heroSize(text, max = 48, budget = 86) {
  return Math.min(max, budget / (0.56 * Math.max(1, String(text).length)));
}
