// Shared by the dataset script and the API: a small "shape of your year" vector.

export function features(s) {
  const c = s.totals.contributions || 0;
  const t = c || 1;
  const weekend = s.days.totalInRange ? (s.days.weekday[0] + s.days.weekday[6]) / s.days.totalInRange : 0;
  return {
    v: [
      Math.min(1, Math.log10(c + 1) / 4),
      s.days.elapsed ? s.days.active / s.days.elapsed : 0,
      Math.min(1, (s.totals.prs / t) * 3),
      Math.min(1, (s.totals.reviews / t) * 3),
      Math.min(1, (s.totals.issues / t) * 5),
      weekend,
      Math.min(1, s.days.longestStreak.length / 100),
    ],
    lang: s.languages[0]?.name || null,
  };
}

/** Closest entry by Euclidean distance, with a small penalty for a different top language. */
export function nearest(f, list, excludeLogin) {
  let best = null;
  let bestD = Infinity;
  for (const e of list) {
    if (excludeLogin && e.login.toLowerCase() === excludeLogin.toLowerCase()) continue;
    let d = 0;
    for (let i = 0; i < f.v.length; i++) d += (f.v[i] - e.f.v[i]) ** 2;
    d = Math.sqrt(d) + (f.lang && e.f.lang && f.lang !== e.f.lang ? 0.12 : 0);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best ? { ...best, distance: bestD } : null;
}
