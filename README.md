<p align="center">
  <img src="docs/img/logo.png" width="120" alt="Coder Wrapped logo" />
</p>

<h1 align="center">Coder Wrapped</h1>

<p align="center">
  <b>Your GitHub year, as a story.</b><br/>
  A Spotify Wrapped-style year in review for any GitHub account: tap through your year in code, then share it to your Instagram story.
</p>

<p align="center">
  <a href="https://coderwrapped.vercel.app"><b>▶ Try it: coderwrapped.vercel.app</b></a>
</p>

<p align="center">
  <img src="docs/img/slide-total.png" width="19%" alt="Total contributions slide" />
  <img src="docs/img/slide-archive.png" width="19%" alt="Code archive slide" />
  <img src="docs/img/slide-streak.png" width="19%" alt="Longest streak slide" />
  <img src="docs/img/slide-race.png" width="19%" alt="Repo sprint slide" />
  <img src="docs/img/slide-club.png" width="19%" alt="Club slide" />
</p>

## How to use it

1. Open [coderwrapped.vercel.app](https://coderwrapped.vercel.app) and type any GitHub username. No sign-in needed for public data.
2. Most of your work is in private repos? Connect **read-only** right after the username step. You pick the repos; nothing is written, no code is read, nothing is stored.
3. Tap through the story (tap right: next, tap left: back, hold: pause).
4. At the end, swipe to pick a card and hit **Add to your story**.

### Share cards

Pick one of seven 1080x1920 cards, made for Instagram stories (the header stays clear of Instagram's avatar and name overlay):

<p align="center">
  <img src="docs/img/card-poster.png" width="13.5%" alt="Poster card" />
  <img src="docs/img/card-numbers.png" width="13.5%" alt="Numbers card" />
  <img src="docs/img/card-languages.png" width="13.5%" alt="Languages card" />
  <img src="docs/img/card-club.png" width="13.5%" alt="Club card" />
  <img src="docs/img/card-hour.png" width="13.5%" alt="Hour card" />
  <img src="docs/img/card-year.png" width="13.5%" alt="Year card" />
  <img src="docs/img/card-codeage.png" width="13.5%" alt="Code age card" />
</p>

Private repo names are masked as "Private repo #1" on every shared card.

## What's inside

Story slides, inspired by Spotify Wrapped:

| Slide | Spotify Wrapped analogue |
| --- | --- |
| Contribution quiz, then total contributions | Top Song Quiz |
| Code Archive: every day of the year in 12 mini calendars | Listening Archive |
| Longest streak | |
| Language quiz, then top 5 languages | Top genres |
| Code Age: the average birth year of your languages | Listening Age |
| Repo Sprint: animated race of your top repos | Top Artist Sprint |
| Your hour: 24-hour commit clock | |
| Favorite weekday and peak month | |
| Team player: PRs, reviews and issues, with one of seven personas (reviewer, PR machine, issue hunter, open source wanderer, team glue, one-person army, solo) | |
| Commit message trivia and first commit of the year | |
| New repos and stars | |
| Your Club: one of 11 developer clubs with a role (Night Owls, Dawn, Weekend Warriors, Code Review Council, Polyglot, Marathon, Sprinters, Builders, Bug Hunters, Office Hours, Explorers) and the evidence behind it | Wrapped Clubs |
| Summary card (PNG download, share) and friend battle | Wrapped Party |

### Motion and sound

The story is built like a motion-design reel, not a slide deck:

- **Brand atom:** the GitHub contribution square. It shows up as the landing-page year (drawn in a 3x5 pixel font), as cell clusters, as the 12-month archive, and as transitions.
- **Tile transitions:** each slide change floods the screen with contribution tiles that ripple out from the persistent "subject" square, then clear to reveal the next slide.
- **Persistent subject:** one square travels between slides along an arc, changing size, color and rotation, so the story reads as one continuous world.
- **Kinetic type:** titles slam in per character behind a mask, labels type on, numbers roll with a punch when they land, and giant cropped words drift behind the content.
- **Motion rules** (from [motion-kit](https://github.com/hughminhphan/motion-kit)): a named curve per move (`land`, `whip`, `heavy`, `punch`), uneven reaction offsets instead of even staggers, and a slow camera drift during holds.
- **Procedural soundtrack:** a 118 BPM WebAudio loop with transition whooshes and quiz blips. One master clock drives both the slides and the music. Tiles start covering half a beat early, so each cut and its accent flash land on the bar line. Manual taps snap to the next half-beat. Press `m` or the speaker icon to mute.
- **Video export:** the summary slide renders a ~22 second 1080x1920 MP4 in the browser, with the same soundtrack. It uses a canvas, WebCodecs and [Mediabunny](https://github.com/Vanilagy/mediabunny), so no server or ffmpeg is needed. The button only appears in browsers with WebCodecs.

### Private repos: read-only GitHub App (opt-in, right after the username)

GitHub's contribution API only returns a *count* for private work. When most of a user's year is private, the app offers **"Connect read-only"** right after the username step. The design goal is the smallest possible access:

- **Never write access.** The app never requests the `repo` scope. A classic OAuth App only ever asks for `read:user`, which means no private repos. Private repos can only be connected through a **GitHub App** with read-only permissions, where the user picks which repos to share.
- **What is read:** commit dates and first-line messages (from commit search), PR and review counts, and repo language byte shares. **What is never read:** file contents. No endpoint that returns code is called.
- **Nothing is stored.** Private stats are computed on request, sent with `Cache-Control: no-store`, and only shown to the signed-in owner. The session cookie lasts 8 hours, the same as GitHub App user tokens. The summary has "Disconnect" and a link to remove the app on GitHub.
- **Shared images and videos** mask private repo names as "Private repo #1".

**GitHub App setup** (Settings → Developer settings → GitHub Apps → New):

| Setting | Value |
| --- | --- |
| Callback URL | `https://<domain>/api/auth/callback` |
| Request user authorization (OAuth) during installation | on |
| Expire user authorization tokens | on |
| Webhook | off |
| Repository permissions → Metadata | Read-only (required by GitHub) |
| Repository permissions → Contents | Read-only. Commit history lives under this permission; we only call commit *search*, never file endpoints. |
| Repository permissions → Pull requests | Read-only (PR and review counts) |
| Everything else | No access |
| Where can it be installed | Any account |

Set `GITHUB_APP=1`, `GITHUB_APP_SLUG` (from `github.com/apps/<slug>`), and the app's `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. Connecting runs in this order: authorize → if the app isn't installed yet, GitHub's install screen to pick repos → back to your story. GitHub's consent screen will say "Read access to code, metadata and pull requests", because GitHub groups commit history under Contents. The connect screen tells users plainly what is and isn't read. Org repos need the org to install the app.

**Without org approval** the work still counts: GitHub includes it in the calendar total, streak, active days and weekday split. Only the details (repo names, languages, hours, PR counts) are missing. The app says so openly:

- a **"Covert operations"** slide shows how many contributions are in repos we can't see (total minus visible commits, PRs, issues and reviews);
- counts that may be incomplete get a "+" (for example "26+ pull requests");
- the connect screen explains this before anyone connects.

### Share cards (pick one, Spotify-style)

The last screen has a swipeable picker of 1080x1920 cards: **poster, numbers, top languages, club, your hour, the whole year, code age**. Cards appear only when there is data for them. "Add to your story", "Share" and download all use the card in the middle. Templates live in `public/card.js` (`shareTemplates`, `renderTemplate`). Private repo names are masked on every card unless the owner opts in.

### Instagram flow

- Story link stickers open Instagram's in-app browser, which blocks downloads and the share sheet. The app detects it (`IN_APP`).
- **"Add to your story"** opens the share sheet in Safari and Chrome (Instagram → Story). In in-app browsers it shows the image full screen, with "press and hold to save" steps and a copy-link button.
- Visitors who arrive from someone's link see a **"Make yours →"** pill during the story.

### Sharing and growth loops

- **Share links** look like `/u/<login>`. Crawlers get per-user link-preview tags (for example "Sindre's 2026 Coder Wrapped: Marathon Club" and "6,333 contributions · 90-day streak"), and people are redirected to the story.
- **Visitors from a share link** see the story in the third person ("This is Dan's 2026") and get a "See your own Wrapped" button. After watching their own, the battle button is pre-filled with the friend who shared it.
- **README badge:** the summary slide copies `[![Coder Wrapped](/api/badge?u=<login>)](/u/<login>)`, an SVG with the user's club, a calendar strip and key numbers.
- **Example usernames** on the landing page let people try it without typing.

### Opt-in comparison pool (percentile + dev twin)

No one is added without consent: there is no scraping or random sampling, and there is no list of famous developers.

- On your own Wrapped (signed in with GitHub), the summary shows **Join the comparison pool**. Only the signed-in owner can add or remove themselves (`POST` / `DELETE /api/pool`).
- The pool stores your public numbers (contributions plus a small feature vector), your name and your avatar. Private work is never stored.
- From the pool you get:
  - **"Top X% in the Wrapped pool\*"**, which needs at least 30 members and is always labelled with the pool size;
  - **"Your dev twin"**, the closest other member, which needs at least 5 other members. Members are told they may appear as someone's twin.
- Storage: Upstash Redis via `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. Locally the pool is a JSON file in `.data/`.

Other social slides and links:

- **Battles need consent from both sides.** A signed-in user creates an invite link (`/b/<code>`, valid for 30 days). The friend opens it, signs in with their own GitHub account and accepts. Nothing about the invitee is shown or computed before they accept, and you cannot type someone's username to battle them. After acceptance, both public numbers appear side by side, either participant can share a 1080x1350 VS card, and either can delete the battle. API: `POST/GET/DELETE /api/battle`.

### Data honesty

- Commit hours, words and the repo race come from a sample of up to 400 commits, one search page per quarter. The commit-message slide shows percentages and says how big the sample is.
- Stars are labelled all-time. Only stars on repos created this year are shown as this year's.
- When repos contributed to hits GitHub's limit of 25, it is shown as "25+".
- When at least 90% of commit times are in UTC (CI or containers), the clock slide is skipped and the night and dawn clubs are not assigned.
- Accounts with fewer than 30 contributions get the Explorers Club and a gentler story.
- Every club reveal shows the evidence behind it, for example "35% of your commits land after 9pm".

Add `?hold=1` to the URL to keep each slide on screen until you tap, which helps when reviewing the motion.

Other features: Turkish and English UI, tap / swipe / keyboard navigation, hold to pause, and deep links (`/?u=<username>`, optional `&year=2025`).

## How it works

- `public/`: static frontend in vanilla JS, with no build step. [GSAP](https://gsap.com) 3.13 (with CustomEase) loads from cdnjs, and Mediabunny loads from jsDelivr only when a video is rendered.
- Public `/api/wrapped` responses are sent with `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`, so the Vercel CDN absorbs viral spikes. Private data is only returned for `?self=1` from the signed-in owner, and is never cached.
- `api/`: serverless functions that run as Vercel functions, or locally via `dev-server.js`.
  - `GET /api/wrapped?user=<login>&year=<yyyy>`: fetches GitHub GraphQL (`contributionsCollection`) and REST commit search, then computes the stats in `lib/stats.js`.
  - `/api/auth/login`, `/api/auth/callback`, `/api/auth/logout`, `/api/me`: GitHub OAuth. The token is stored in an AES-GCM encrypted, HttpOnly cookie.
- **Username mode** uses the server's `GITHUB_TOKEN` and only shows public data. Private repos are filtered out.
- **Signed-in mode** uses the visitor's own token, but only when they view their own Wrapped. Private repo names and commit times are then included.

## Run locally

Requires Node 20 or newer. There are no dependencies.

```bash
cp .env.example .env   # set GITHUB_TOKEN (and OAuth vars if you want login)
npm run dev            # http://localhost:3000
```

## Deploy (Vercel)

1. Push this repo to GitHub and import it in Vercel. No framework preset or build command is needed.
2. Create a GitHub App as described in [Private repos](#private-repos-read-only-github-app-opt-in-right-after-the-username) (or a plain OAuth App with callback `https://<your-domain>/api/auth/callback` if you only want public data and sign-in).
3. Set these environment variables in Vercel: `GITHUB_TOKEN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `BASE_URL`, and for the GitHub App `GITHUB_APP=1` and `GITHUB_APP_SLUG`. `SESSION_SECRET` is optional (derived from the client secret when unset).
4. Optional: add Upstash Redis from Vercel → Storage (free plan) for the comparison pool and battles. Both `UPSTASH_REDIS_REST_*` and Vercel's `KV_REST_API_*` names work.

`GITHUB_TOKEN` should be a token with **no scopes** (public data only). Do not use a token that can read your private repos: a visitor who searches for your username would get public mode, but the token owner's private contribution counts can still show up in GitHub's totals.

## Notes

- Results are cached in memory for 1 hour per user.
- Inspired by Spotify Wrapped. Not affiliated with GitHub or Spotify.

## License

[MIT](LICENSE)
