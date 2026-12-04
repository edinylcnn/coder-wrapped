const API = 'https://api.github.com';
const UA = 'github-wrapped';

export class GitHubError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

export async function gql(token, query, variables) {
  const r = await fetch(`${API}/graphql`, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': UA,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (r.status === 401) throw new GitHubError('GitHub token is invalid or expired', 401);
  const json = await r.json().catch(() => ({}));
  if (json.errors?.length) {
    const notFound = json.errors.find((e) => e.type === 'NOT_FOUND');
    if (notFound) throw new GitHubError('User not found', 404);
    throw new GitHubError(json.errors[0].message || 'GitHub GraphQL error', 502);
  }
  if (!r.ok) throw new GitHubError(`GitHub responded ${r.status}`, r.status === 403 ? 429 : 502);
  return json.data;
}

export async function rest(token, path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': UA };
  if (token) headers.Authorization = `bearer ${token}`;
  const r = await fetch(`${API}${path}`, { headers });
  if (!r.ok) {
    const body = process.env.GW_DEBUG ? (await r.text()).slice(0, 200) : '';
    throw new GitHubError(`GitHub responded ${r.status} ${body}`, r.status);
  }
  return r.json();
}

const WRAPPED_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!, $privacy: RepositoryPrivacy) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 400)
    createdAt
    followers { totalCount }
    following { totalCount }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository {
          nameWithOwner
          name
          description
          url
          isPrivate
          stargazerCount
          primaryLanguage { name color }
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
    }
    starred: repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: $privacy,
                 orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes { name stargazerCount isPrivate }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: $privacy,
                 orderBy: { field: CREATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        createdAt
        stargazerCount
        forkCount
        isPrivate
        primaryLanguage { name color }
      }
    }
  }
}`;

// Commit search is rate limited (30 req/min per token), so we take one page per
// quarter: 4 requests spread the sample over the whole year. Q1 is sorted
// ascending, so its first item is also the first commit of the year.
async function searchCommits(token, login, from, to, includePrivate) {
  const y = Number(from.slice(0, 4));
  const end = to.slice(0, 10);
  const quarters = [
    [`${y}-01-01`, `${y}-03-31`, 'asc'],
    [`${y}-04-01`, `${y}-06-30`, 'desc'],
    [`${y}-07-01`, `${y}-09-30`, 'desc'],
    [`${y}-10-01`, `${y}-12-31`, 'desc'],
  ].filter(([a]) => a <= end);
  let limited = false;
  let totalCount = 0;
  // Your own (private) Wrapped uses your own rate limit, so it can afford 2 pages per quarter.
  const perQuarter = includePrivate ? 2 : 1;
  const pages = await Promise.all(
    quarters.map(async ([a, b, order]) => {
      const q = encodeURIComponent(`author:${login} author-date:${a}..${b < end ? b : end}`);
      const items = [];
      for (let page = 1; page <= perQuarter; page++) {
        try {
          const res = await rest(token, `/search/commits?q=${q}&sort=author-date&order=${order}&per_page=100&page=${page}`);
          if (page === 1) totalCount += res.total_count || 0;
          items.push(...(res.items || []));
          if ((res.items || []).length < 100) break;
        } catch (e) {
          if (process.env.GW_DEBUG) console.error('[debug] commit search', e.status, e.message);
          if (e.status === 403 || e.status === 429) limited = true;
          break;
        }
      }
      return items;
    })
  );
  const clean = (c) => ({
    date: c.commit?.author?.date || null, // ISO with the author's own UTC offset
    message: (c.commit?.message || '').split('\n')[0].slice(0, 140),
    repo: c.repository?.full_name || '',
    private: !!c.repository?.private,
  });
  const visible = (c) => includePrivate || !c.repository?.private;
  const first = (pages[0] || []).find(visible);
  return {
    commits: pages.flat().filter(visible).map(clean),
    first: first ? clean(first) : null,
    limited,
    // Includes private repos the token can read. Only meaningful for your own Wrapped.
    totalCount,
  };
}

const PREV_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar { totalContributions }
    }
  }
}`;

// PR / review / issue counts via issue search. Unlike the contribution API this sees
// private repos the token can read, so your own Wrapped gets real numbers.
async function searchCounts(token, login, from, to) {
  const range = `${from.slice(0, 10)}..${to.slice(0, 10)}`;
  const count = async (q) => {
    try {
      const r = await rest(token, `/search/issues?q=${encodeURIComponent(q)}&per_page=1`);
      if (process.env.GW_DEBUG) console.error('[debug] issue search', q, r.total_count);
      return r.total_count ?? null;
    } catch (e) {
      if (process.env.GW_DEBUG) console.error('[debug] issue search failed', e.status, e.message);
      return null;
    }
  };
  const [prs, reviews, issues] = await Promise.all([
    count(`type:pr author:${login} created:${range}`),
    count(`type:pr reviewed-by:${login} -author:${login} updated:${range}`),
    count(`type:issue author:${login} created:${range}`),
  ]);
  return { prs, reviews, issues };
}

async function repoDetails(token, commits) {
  const counts = new Map();
  for (const c of commits) counts.set(c.repo, (counts.get(c.repo) || 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  const q = `query {${top
    .map(([full], i) => {
      const [owner, name] = full.split('/');
      return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
        nameWithOwner name description url isPrivate stargazerCount
        primaryLanguage { name color }
        languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
      }`;
    })
    .join('\n')}}`;
  let data = {};
  try {
    const r = await fetch(`${API}/graphql`, {
      method: 'POST',
      headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ query: q }),
    });
    data = (await r.json()).data || {};
  } catch {
    /* fall back to names only */
  }
  return top.map(([full, sample], i) => ({ sample, repo: data[`r${i}`] || { nameWithOwner: full, name: full.split('/')[1], isPrivate: true, stargazerCount: 0, languages: { edges: [] } } }));
}

export async function fetchRaw(token, login, year, { includePrivate, skipSearch = false }) {
  const now = new Date();
  const from = new Date(Date.UTC(year, 0, 1)).toISOString();
  const endOfYear = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const to = (endOfYear < now ? endOfYear : now).toISOString();
  if (new Date(from) > now) throw new GitHubError('Year has not started yet', 400);

  // Same date range one year earlier, for "you vs last year".
  const prevFrom = new Date(Date.UTC(year - 1, 0, 1)).toISOString();
  const prevTo = new Date(new Date(to).getTime() - 365 * 864e5).toISOString();
  const [data, search, prev] = await Promise.all([
    gql(token, WRAPPED_QUERY, { login, from, to, privacy: includePrivate ? null : 'PUBLIC' }),
    skipSearch ? { commits: [], first: null, limited: false } : searchCommits(token, login, from, to, includePrivate),
    gql(token, PREV_QUERY, { login, from: prevFrom, to: prevTo }).catch(() => null),
  ]);
  if (!data?.user) throw new GitHubError('User not found', 404);
  // GitHub's contribution API only gives a count for private work, so for your own
  // Wrapped we describe the repos seen in the commit sample instead.
  if (includePrivate) {
    const [details, counts] = await Promise.all([
      search.commits.length ? repoDetails(token, search.commits) : null,
      searchCounts(token, login, from, to),
    ]);
    if (details) search.repoDetails = details;
    search.counts = counts;
  }
  const prevTotal = prev?.user?.contributionsCollection?.contributionCalendar?.totalContributions ?? null;
  return { user: data.user, search, prevTotal, from, to, year };
}
