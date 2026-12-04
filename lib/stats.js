// Turns raw GitHub data into Wrapped-style stats.

// First public release year of each language. Used for "Code Age"
// (a nod to Spotify's "Listening Age").
const LANG_YEAR = {
  Assembly: 1949, Fortran: 1957, Lisp: 1958, COBOL: 1959, Pascal: 1970, C: 1972,
  Makefile: 1976, TeX: 1978, Batchfile: 1981, 'Objective-C': 1984, MATLAB: 1984,
  'C++': 1985, 'Emacs Lisp': 1985, Erlang: 1986, Perl: 1987, Shell: 1989, Haskell: 1990,
  Python: 1991, 'Vim Script': 1991, HTML: 1993, Lua: 1993, R: 1993, 'Objective-C++': 1993,
  JavaScript: 1995, Java: 1995, Ruby: 1995, PHP: 1995, CSS: 1996, OCaml: 1996,
  'C#': 2000, CMake: 2000, HLSL: 2002, 'Visual Basic .NET': 2002, Groovy: 2003, Nix: 2003,
  Scala: 2004, GLSL: 2004, ShaderLab: 2005, 'F#': 2005, SCSS: 2006, PowerShell: 2006,
  Clojure: 2007, Nim: 2008, Go: 2009, Kotlin: 2011, Dart: 2011, TypeScript: 2012,
  Elixir: 2012, Julia: 2012, Elm: 2012, Dockerfile: 2013, Swift: 2014, Vue: 2014,
  Solidity: 2014, Crystal: 2014, Hack: 2014, 'Jupyter Notebook': 2014, Rust: 2015,
  Svelte: 2016, Zig: 2016, MDX: 2018, V: 2019, Astro: 2021, Mojo: 2023, Gleam: 2024,
};

const STOPWORDS = new Set(
  ('the and for with from into this that add update use fix feat chore refactor docs test tests style ' +
    'ci build perf wip merge branch pull request main master remote tracking of to in on a an is it ' +
    'as by be at or not more some new remove removed added updated fixed initial commit readme md ' +
    've ile bir için ve da de bu bump bumps version release deps dependencies dependency lock package ' +
    'json yml yaml src lib dist changelog changes minor patch major')
    .split(' ')
);

function hourOf(iso) {
  // "2026-03-04T23:12:00.000+03:00" -> 23, i.e. the author's local hour.
  const m = /T(\d{2}):/.exec(iso || '');
  return m ? Number(m[1]) : null;
}

// Automated commits would skew word stats and "chaos" picks.
const BOT_RE = /^(bump|chore\(deps|build\(deps|merge (pull request|branch|remote)|update dependency|\[bot\])/i;
const VERSION_RE = /^v?\d+(\.\d+){1,3}(-[\w.]+)?$/;
const CHAOS_WORDS = /\b(asdf|please|pls|why|again|finally|oops|wtf|damn|hotfix|revert|works?\b|wip|idk|lol|ugh|fml|maybe|test(ing)?|final|actually|hack|temp|stuff|things|whatever|sorry|help)\b/i;

function chaosScore(m) {
  if (!m || BOT_RE.test(m) || VERSION_RE.test(m)) return 0;
  let s = 0;
  const letters = m.replace(/[^a-zA-Z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase()) s += 3;
  if (CHAOS_WORDS.test(m)) s += 3;
  if (m.length <= 6) s += 2;
  if (/[!?]{2,}|\.{3}/.test(m)) s += 1;
  if (/^[a-z]/.test(m) && m.split(' ').length <= 2) s += 1;
  return s;
}

function clubFor(s) {
  const { hours, days, totals, languages } = s;
  const scores = {};
  if (s.lowActivity) return { key: 'explorer', role: 'rising', scores: {}, evidence: { kind: 'explorer', value: s.user.joinedYear } };
  const enoughCommits = hours.sample >= 20 && hours.reliable;
  scores.night = enoughCommits ? hours.nightShare / 0.3 : 0;
  scores.dawn = enoughCommits ? hours.dawnShare / 0.22 : 0;
  const weekendShare = days.totalInRange ? (days.weekday[0] + days.weekday[6]) / days.totalInRange : 0;
  scores.weekend = weekendShare / 0.36;
  const collab = totals.contributions ? (totals.reviews + totals.prs + totals.issues) / totals.contributions : 0;
  scores.review = collab / 0.32;
  scores.polyglot = languages.filter((l) => l.share >= 0.05).length / 5;
  scores.marathon = days.elapsed ? days.active / days.elapsed / 0.55 : 0;
  if (days.longestStreak.length >= 30) scores.marathon += 0.4;
  // Newer clubs, each from data we already have.
  const avgActive = days.active ? days.totalInRange / days.active : 0;
  scores.sprinter = avgActive && days.busiest.count >= 15 ? days.busiest.count / avgActive / 9 : 0;
  scores.builder = (s.created?.count || 0) >= 8 ? s.created.count / 18 : 0;
  const cw = s.commitWords || {};
  scores.bughunter = cw.sample >= 30 ? cw.fix / cw.sample / 0.28 : 0;
  scores.office = enoughCommits ? hours.officeShare / 0.62 : 0;

  let key = 'marathon';
  for (const k of Object.keys(scores)) if (scores[k] > scores[key]) key = k;
  const top = scores[key];
  const role = top >= 1.5 ? 'legend' : top >= 1 ? 'core' : 'rising';
  for (const k of Object.keys(scores)) scores[k] = Math.round(scores[k] * 100) / 100;
  // The proof shown under the reveal: why you are in this club.
  const evidence = {
    night: { kind: 'night', value: Math.round(hours.nightShare * 100) },
    dawn: { kind: 'dawn', value: Math.round(hours.dawnShare * 100) },
    weekend: { kind: 'weekend', value: Math.round(weekendShare * 100) },
    review: { kind: 'review', value: totals.prs + totals.reviews },
    polyglot: { kind: 'polyglot', value: languages.filter((l) => l.share >= 0.05).length },
    marathon: { kind: 'marathon', value: days.elapsed ? Math.round((days.active / days.elapsed) * 100) : 0 },
    sprinter: { kind: 'sprinter', value: days.busiest.count },
    builder: { kind: 'builder', value: s.created?.count || 0 },
    bughunter: { kind: 'bughunter', value: cw.sample ? Math.round((cw.fix / cw.sample) * 100) : 0 },
    office: { kind: 'office', value: Math.round(hours.officeShare * 100) },
  }[key];
  return { key, role, scores, evidence };
}

export function computeStats(raw, { includePrivate }) {
  const { user, search, year, from, to } = raw;
  const cc = user.contributionsCollection;

  // ---- Calendar ----
  const toDate = to.slice(0, 10);
  const calendar = [];
  for (const w of cc.contributionCalendar.weeks) {
    for (const d of w.contributionDays) {
      if (d.date >= from.slice(0, 10) && d.date <= toDate) {
        calendar.push({ date: d.date, count: d.contributionCount, weekday: d.weekday });
      }
    }
  }
  calendar.sort((a, b) => (a.date < b.date ? -1 : 1));

  const weekday = [0, 0, 0, 0, 0, 0, 0];
  const months = new Array(12).fill(0);
  let busiest = { date: null, count: 0 };
  let active = 0;
  let run = 0;
  let runStart = null;
  let longest = { length: 0, start: null, end: null };
  let totalInRange = 0;
  for (const d of calendar) {
    weekday[d.weekday] += d.count;
    months[Number(d.date.slice(5, 7)) - 1] += d.count;
    totalInRange += d.count;
    if (d.count > busiest.count) busiest = { date: d.date, count: d.count };
    if (d.count > 0) {
      active++;
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
    } else {
      run = 0;
    }
  }
  const currentStreak = run;

  // Longest break: the longest run of zero days after the first active day.
  let gap = 0;
  let gapStart = null;
  let longestBreak = { length: 0, start: null, end: null };
  let seenActive = false;
  for (const d of calendar) {
    if (d.count > 0) {
      seenActive = true;
      gap = 0;
    } else if (seenActive) {
      if (gap === 0) gapStart = d.date;
      gap++;
      if (gap > longestBreak.length) longestBreak = { length: gap, start: gapStart, end: d.date };
    }
  }

  // ---- Hours (from commit search sample) ----
  const hourCounts = new Array(24).fill(0);
  const commits = search.commits;
  for (const c of commits) {
    const h = hourOf(c.date);
    if (h !== null) hourCounts[h]++;
  }
  const sample = hourCounts.reduce((a, b) => a + b, 0);
  const sumHours = (hs) => hs.reduce((a, h) => a + hourCounts[h], 0);
  const peakHour = sample ? hourCounts.indexOf(Math.max(...hourCounts)) : null;
  // Containers and CI often commit in UTC; then the "hour" says nothing about the person.
  const utc = commits.filter((c) => /(Z|[+-]00:00)$/.test(c.date || '')).length;
  const reliable = sample < 10 || utc / sample < 0.9;
  // Office hours: Mon-Fri, 09:00-17:59 in the author's own local time.
  const office = commits.filter((c) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(c.date || '');
    if (!m) return false;
    const dow = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
    const h = +m[4];
    return dow >= 1 && dow <= 5 && h >= 9 && h <= 17;
  }).length;
  const officeShare = sample ? office / sample : 0;
  const nightShare = sample ? sumHours([21, 22, 23, 0, 1, 2, 3, 4]) / sample : 0;
  const dawnShare = sample ? sumHours([5, 6, 7, 8]) / sample : 0;

  // ---- Repos & languages ----
  let repoContribs = cc.commitContributionsByRepository
    .filter((r) => includePrivate || !r.repository.isPrivate)
    .map((r) => ({ commits: r.contributions.totalCount, repo: r.repository }));
  // Your own Wrapped with private work: repos come from the commit sample, scaled to the
  // real commit count, because GitHub hides private repos in the contribution API.
  const privateBoost = includePrivate && search.repoDetails?.length && cc.restrictedContributionsCount > 0;
  if (privateBoost) {
    const sampleSize = search.repoDetails.reduce((a, r) => a + r.sample, 0) || 1;
    const scale = Math.max(1, (search.totalCount || sampleSize) / search.commits.length);
    repoContribs = search.repoDetails.map((r) => ({ commits: Math.round(r.sample * scale), repo: r.repo }));
  }

  const langWeight = new Map();
  const addLang = (name, color, w) => {
    if (!name || w <= 0) return;
    const cur = langWeight.get(name) || { name, color, weight: 0 };
    cur.weight += w;
    langWeight.set(name, cur);
  };
  for (const { commits: n, repo } of repoContribs) {
    const edges = repo.languages?.edges || [];
    const total = edges.reduce((a, e) => a + e.size, 0);
    if (total > 0) for (const e of edges) addLang(e.node.name, e.node.color, (n * e.size) / total);
    else if (repo.primaryLanguage) addLang(repo.primaryLanguage.name, repo.primaryLanguage.color, n);
  }
  const ownRepos = user.repositories.nodes.filter((r) => includePrivate || !r.isPrivate);
  if (langWeight.size === 0) {
    for (const r of ownRepos) if (r.primaryLanguage) addLang(r.primaryLanguage.name, r.primaryLanguage.color, 1);
  }
  const langTotal = [...langWeight.values()].reduce((a, l) => a + l.weight, 0);
  const languages = [...langWeight.values()]
    .map((l) => ({ name: l.name, color: l.color || '#888', share: langTotal ? l.weight / langTotal : 0 }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 8);

  let codeAge = null;
  {
    let w = 0;
    let sum = 0;
    for (const l of languages) {
      const y = LANG_YEAR[l.name];
      if (y) {
        w += l.share;
        sum += l.share * y;
      }
    }
    if (w > 0.2) {
      const y = Math.round(sum / w);
      codeAge = { year: y, age: year - y };
    }
  }

  const repos = repoContribs
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 5)
    .map(({ commits: n, repo }) => ({
      name: repo.name,
      nameWithOwner: repo.nameWithOwner,
      url: repo.url,
      description: repo.description,
      commits: n,
      stars: repo.stargazerCount,
      language: repo.primaryLanguage?.name || null,
      color: repo.primaryLanguage?.color || null,
      private: repo.isPrivate,
    }));

  // Monthly commits per top repo, for the "repo race".
  const raceRepos = repos.slice(0, 5).map((r) => r.nameWithOwner);
  const race = raceRepos.map((name) => ({ name, months: new Array(12).fill(0) }));
  for (const c of commits) {
    const i = raceRepos.indexOf(c.repo);
    if (i >= 0 && c.date) race[i].months[Number(c.date.slice(5, 7)) - 1]++;
  }

  const created = ownRepos.filter((r) => r.createdAt.slice(0, 4) === String(year));
  const starRepos = user.starred.nodes.filter((r) => includePrivate || !r.isPrivate);
  const starsTotal = starRepos.reduce((a, r) => a + r.stargazerCount, 0);
  const shiniest = starRepos[0] || null;

  // ---- Commit messages ----
  const human = commits.filter((c) => !BOT_RE.test(c.message));
  const count = (re) => human.filter((c) => re.test(c.message)).length;
  const repoTokens = new Set(
    commits.flatMap((c) => c.repo.toLowerCase().split(/[\/._-]+/)).filter((w) => w.length > 2)
  );
  const words = new Map();
  for (const c of human) {
    for (const w of c.message.toLowerCase().match(/[a-zçğıöşü][a-zçğıöşü'-]{2,}/g) || []) {
      if (STOPWORDS.has(w) || repoTokens.has(w)) continue;
      words.set(w, (words.get(w) || 0) + 1);
    }
  }
  const topWord = [...words.entries()].sort((a, b) => b[1] - a[1])[0];
  let chaos = null;
  let best = 1;
  for (const c of human) {
    const sc = chaosScore(c.message);
    if (sc > best) {
      best = sc;
      chaos = c;
    }
  }
  const commitWords = {
    sample: human.length,
    chaos,
    fix: count(/\bfix(e[sd])?\b|\bbug/i),
    feat: count(/\bfeat|\badd(ed|s)?\b/i),
    wip: count(/\bwip\b/i),
    typo: count(/\btypo/i),
    topWord: topWord && topWord[1] >= 3 ? { word: topWord[0], count: topWord[1] } : null,
    first: search.first,
    last: commits[0] || null,
  };

  const totals = {
    contributions: cc.contributionCalendar.totalContributions,
    commits: privateBoost ? Math.max(cc.totalCommitContributions, search.totalCount || 0) : cc.totalCommitContributions,
    // Your own Wrapped: search sees private repos, the contribution API does not.
    prs: Math.max(cc.totalPullRequestContributions, (includePrivate && search.counts?.prs) || 0),
    issues: Math.max(cc.totalIssueContributions, (includePrivate && search.counts?.issues) || 0),
    reviews: Math.max(cc.totalPullRequestReviewContributions, (includePrivate && search.counts?.reviews) || 0),
    reposContributedTo: repoContribs.length,
    reposCapped: !privateBoost && cc.commitContributionsByRepository.length >= 25,
    restricted: cc.restrictedContributionsCount,
  };

  const elapsed = calendar.length;
  const stats = {
    year,
    mode: includePrivate ? 'private' : 'public',
    generatedAt: new Date().toISOString(),
    user: {
      login: user.login,
      name: user.name,
      avatarUrl: user.avatarUrl,
      joinedYear: Number(user.createdAt.slice(0, 4)),
      followers: user.followers.totalCount,
      following: user.following.totalCount,
      publicRepos: user.repositories.totalCount,
    },
    totals,
    calendar: calendar.map((d) => d.count),
    calendarStart: calendar[0]?.date || null,
    days: {
      active,
      elapsed,
      totalInRange,
      busiest,
      longestStreak: longest,
      longestBreak,
      currentStreak,
      weekday,
      months,
    },
    hours: { counts: hourCounts, sample, peakHour, nightShare, dawnShare, officeShare, reliable },
    languages,
    codeAge,
    repos,
    race,
    created: {
      count: created.length,
      stars: created.reduce((a, r) => a + r.stargazerCount, 0),
      names: created.slice(0, 3).map((r) => r.name),
    },
    starsTotal,
    shiniest: shiniest ? { name: shiniest.name, stars: shiniest.stargazerCount } : null,
    commitWords,
    prev: raw.prevTotal != null ? { year: year - 1, total: raw.prevTotal } : null,
    sampleLimited: !!search.limited,
    lowActivity: cc.contributionCalendar.totalContributions < 30,
    privateIncluded: !!privateBoost,
    // Work we can count but not see: GitHub includes it in the calendar total, but its
    // repos aren't readable (private repos without access, or orgs that didn't install
    // the app). Shown as a count only.
    hiddenWork: (() => {
      const total = cc.contributionCalendar.totalContributions;
      if (!privateBoost) return cc.restrictedContributionsCount;
      const seen = (search.totalCount || 0) + (search.counts?.prs || 0) + (search.counts?.issues || 0) + (search.counts?.reviews || 0);
      return Math.max(0, total - seen);
    })(),
    privateShare: cc.contributionCalendar.totalContributions ? cc.restrictedContributionsCount / cc.contributionCalendar.totalContributions : 0,
  };
  stats.club = clubFor(stats);
  return stats;
}
