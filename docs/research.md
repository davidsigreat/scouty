# AllianceScope: research notes for an FRC + FTC scouting app

Researched 2026-12-13. Verified means read from the live docs or API on that date. Anything not verified is marked **(unverified)**.

---

## 1. Summary

**Direction (decided 2026-12-13):** AllianceScope is a **stats and results hub** for FRC and FTC in one place, like TBA + Statbotics + FTCScout + FTSee combined. It is **not** a scouting data-collection app. It's free and non-commercial, for the FIRST community and the user's own team.

1. **Nobody covers FRC and FTC in one place.** TBA and Statbotics are FRC only. FTCScout and FTSee are FTC only. One search box, one team page and one event page that work for both programs fills a real gap.
2. **The data already exists. The value is in combining it.** Rankings, results and schedules come from TBA (FRC) and FTCScout (FTC). EPA comes from Statbotics (FRC). Our own metrics fill the holes: EPA for FTC (no public API has it), schedule luck, advancement tracking.
3. **Constraints that shape the architecture:**
   - The FIRST API token **must not ship inside the app**, so FIRST data goes through our own backend. TBA and FTCScout don't strictly need a backend, but sharing a cache keeps us inside FTCScout's ~2 req/s limit and makes pages faster.
   - Free and non-commercial suits every source's terms. We still need the attribution links (FIRST, TBA, FTCScout, Statbotics).
   - We can't scrape FTSee. We can rebuild its ideas (FTC EPA, schedule luck, Worlds tickets) from raw match data.

> Sections 3–4 below (scouting apps and scouting practice) came from the first round of research, when the app was meant for data collection. Keep them as background only.

---

## 2. Data sources

### 2.1 The Blue Alliance (FRC), verified

- **Base URL:** `https://www.thebluealliance.com/api/v3`
- **Auth:** `X-TBA-Auth-Key: <key>` header (a URL parameter also works). Generate keys in the "Read API Keys" section of your TBA account dashboard. A read key is less sensitive than a FIRST token, but proxying it is still cleaner.
- **Caching:** every response has an `ETag`. Send `If-None-Match` and you get a `304` with an empty body when nothing changed. `Cache-Control: max-age` says how long a response stays valid. Use both.
- **Key formats:** team `frc254`, event `2026casj`, match `2026casj_qm12` (also `sf1m1`, `f1m2`).
- **Endpoints useful for scouting** (from `/swagger/api_v3.json`):

| Need | Endpoint |
|---|---|
| Event teams / schedule | `/event/{event_key}/teams/simple`, `/event/{event_key}/matches/simple` |
| Full results + per-alliance score breakdown | `/event/{event_key}/matches`, `/match/{match_key}` |
| Rankings | `/event/{event_key}/rankings` |
| OPR / DPR / CCWM | `/event/{event_key}/oprs` |
| **Component OPRs** (for example auto-only) | `/event/{event_key}/coprs` |
| Match predictions | `/event/{event_key}/predictions` |
| Alliances | `/event/{event_key}/alliances` |
| A team's status at an event | `/team/{team_key}/event/{event_key}/status`, `/event/{event_key}/teams/statuses` |
| Team history | `/team/{team_key}/events/{year}/statuses`, `/team/{team_key}/matches/{year}` |
| Robot photos / CAD / videos | `/team/{team_key}/media/{year}`, `/event/{event_key}/team_media` |
| Score over time within a match | `/match/{match_key}/timeseries`, `/event/{event_key}/matches/timeseries` |
| Robot positions on the field (Zebra MotionWorks) | `/match/{match_key}/zebra_motionworks` |
| Queueing info from Nexus | `/event/{event_key}/nexus_info` |
| Districts, regional advancement | `/district/{key}/rankings`, `/regional_advancement/{year}` |
| API status / current season | `/status` |

- **Webhooks:** TBA POSTs JSON `{message_type, message_data}` to your server, signed with an `X-TBA-HMAC` header. Your server must respond within 10 seconds. Message types: upcoming match, match score, match video, competition level starting, alliance selection, awards posted, event schedule updated, ping, broadcast, verification. Configure them from your TBA account. **This is the clean way to get live updates without polling.**
- **Other:** a Trusted (write) API for offseason events, a full BigQuery replica of the database, and CSV archives on GitHub (`the-blue-alliance-data`).
- **Guidelines:** don't put "The Blue Alliance", "TBA" or their logo in your app's name or branding. Show "Powered by The Blue Alliance" with a link back.

### 2.2 FRC Events API (official, FIRST), verified

- **Base URL:** `https://frc-api.firstinspires.org/v3.0/{season}/...` (docs: `frc-api-docs.firstinspires.org`).
- **Auth:** `Authorization: Basic base64(username:AuthorizationKey)`. Register at `frc-events.firstinspires.org/services/api/register`.
  - ⚠️ *"Publicly distributing an application … that has your username and token in it, encoded or not, WILL result in your token being blocked."* So you need a backend proxy.
  - The token is disabled if not activated within 72 hours, or if no request is made in 12 months.
- **Caching:** `Last-Modified` → send `If-Modified-Since` (returns `304` if unchanged). The custom header `FMS-OnlyModifiedSince` returns **only the changed records**, which is ideal for polling during matches.
- **Freshness:** data comes straight from the field system (FMS) at the venue, with no artificial delay. FMS does not sync while a match is running. If the venue loses internet, data catches up once it reconnects.
- **Endpoints:**
  - `/{season}`: season summary
  - `/{season}/events`, `/{season}/teams`, `/{season}/districts`, `/{season}/avatars`
  - `/{season}/schedule/{eventCode}?tournamentLevel=`
  - `/{season}/matches/{eventCode}`
  - `/{season}/scores/{eventCode}/{tournamentLevel}`: detailed per-alliance score breakdown (the format changes each game)
  - `/{season}/rankings/{eventCode}`, `/{season}/rankings/district`
  - `/{season}/alliances/{eventCode}`
  - `/{season}/awards/event/{eventCode}`, `/awards/team/{team}`, `/awards/list`
  - `/{season}/rankings/district/{qualPerformance|allianceSelection|playoffAdvancement}Calculation`
- **Webhooks:** listed as "COMING SOON".

### 2.3 FTC Events API (official, FIRST), verified

- **Base URL:** `https://ftc-api.firstinspires.org/v2.0/{season}/...`. Same Basic auth model as FRC, with its own registration on `ftc-events.firstinspires.org/services/API`. OpenAPI spec: `ftc-events.firstinspires.org/swagger/v2.0/swagger.json`.
- **Endpoints:** `/{season}` · `/events` · `/teams` · `/schedule/{eventCode}` · `/schedule/{eventCode}/{level}/hybrid` (schedule plus results) · `/matches/{eventCode}` · `/scores/{eventCode}/{level}` · `/rankings/{eventCode}` · `/alliances/{eventCode}` (+`/selection`) · `/awards/...` · **leagues** (`/leagues`, `/leagues/members/{region}/{league}`, `/leagues/rankings/{region}/{league}`) · **advancement** (`/advancement`, `/advancement/{eventCode}`, `/points`, `/source`).
- The docs say *"Information is currently made available after the conclusion of the tournament."* That note is outdated: FTCScout polls this API every minute for live matches (see 6b).

### 2.4 FTCScout (FTC), verified

- **No auth, free.** Rate limit about 1–2 requests per second (the CDN enforces 2.5). Send a descriptive `User-Agent`. **Non-commercial**, because the data inherits FIRST's terms.
- **REST:** `https://api.ftcscout.org/rest/v1`
  - `/teams/:number`, `/teams/:number/events/:season`, `/teams/:number/matches`, `/teams/:number/awards`, `/teams/:number/quick-stats?season=&region=`, `/teams/search`
  - `/events/:season/:code`, `.../matches`, `.../teams` (with stats), `.../awards`, `.../preview` (per-team stats from each team's best prior event), `/events/search/:season`
- **GraphQL:** `https://api.ftcscout.org/graphql` (the playground is at the same URL). I checked the schema by introspection:
  - Queries: `teamByNumber`, `teamsSearch`, `eventByCode`, `eventsSearch`, `tepRecords`, `matchRecords`, `eventsOnDate`, `activeTeamsCount`, `matchesPlayedCount`, `tradWorldRecord`.
  - **Subscription `newMatches`**: live match push over GraphQL subscriptions. This is the best live FTC feed available.
  - Stats are **typed per season**: `TeamEventStats2026` has `rank, rp, wins, losses, opr, avg, dev, …`, and `TeamEventStats2026Group` has component breakdowns (for example `autoPoints`, `dcPoints`, `totalPointsNp`, plus that season's game-specific scoring fields). So you get **component OPRs and non-penalty OPR (npOPR)** for free. Your app's data layer must expect the shape to change every season.
  - `QuickStats`: `tot, auto, dc, eg` plus rank count, for season-wide summaries.
- The site is open source: `github.com/ftc-scout/ftc-scout`.

### 2.5 FTSee (FTC), verified

- A fan-made FTC stats browser with npOPR/auOPR/teOPR and **npEPA/auEPA/teEPA**, regional ranks, "Worlds tickets", schedule luck, and an elite top-1% marker. Season data refreshes nightly, and live events are polled.
- **No public API, and its terms forbid scraping or reusing its data.** Treat it as inspiration only: its EPA for FTC and its "schedule luck" metric are good features to rebuild from raw data yourself.

### 2.6 Statbotics (FRC), partly verified

- **API:** `https://api.statbotics.io/v3/` (no key). Endpoints: `/year/{y}`, `/team/{t}`, `/team_year/{t}/{y}`, `/event/{e}`, `/team_event/{t}/{e}`, `/match/{m}` and plural list versions (`/teams`, `/events`, `/team_events`, `/matches`, …). For bulk data, use the CSV exports on their GitHub. A Python package (`statbotics`) exists **(unverified)**.
- The statbotics.io website returned *"deployment temporarily paused"* (HTTP 402) today, but the API host was up. **Don't make it a hard dependency.**
- **EPA (Expected Points Added) (unverified, from general knowledge):** an Elo-like rating measured in points. It updates after every match and can be split into auto, teleop and endgame. It predicts better than OPR early in an event, because it carries a prior from the team's previous events.

### 2.7 Other sources worth knowing

- **Nexus** (frc.nexus): live FRC queueing and pit info. TBA exposes it through `/event/{key}/nexus_info`.
- **Zebra MotionWorks:** robot positions for some FRC events, through TBA.
- **TBA BigQuery / CSV**, **Statbotics CSV**: bulk history for building prediction models.

---

## 3. Existing scouting apps: what they do

From the GitHub `frc-scouting` topic (201 repositories) and the ScoutingPASS README:

| App | Stack | Notable idea |
|---|---|---|
| **ScoutingPASS** (2451) | Static JS page on GitHub Pages | A JSON config per season; field types: counter, timer, cycle timer, radio, checkbox, **12×6 clickable field image**; **offline**; **QR code** output as TSV pasted into Excel; TBA auto-fills teams; separate pit scouting page |
| **MeanScout** (TeamMeanMachine) | Svelte PWA | Configurable; **peer-to-peer over WebRTC**; **QR codes with fountain codes** (large payloads split across several scannable codes) |
| **Robot-Scouter** | Kotlin/Android + Firebase | Templates, export to spreadsheets |
| **scoutradioz** (FIRSTTeam102) | Node on AWS Lambda | **Multi-team** hosted service, actively maintained |
| **LakeEffectScoutingApp** | Android | **Bluetooth** sync |
| **robototes ScoutingApp** | Kotlin/Android | Templates, pit scouting, **scout schedules** |
| **beariscope** | Flutter | Pitched as "the ultimate FRC strategy app" |
| **Peregrine** (Pigmice) | Go + Postgres | REST backend |

ScoutingPASS's workflow (team 2451): 6 scouts per match, one per robot, on preloaded phones; a lead scout scans QR codes into Excel; the pick list is built in Tableau the night before eliminations.

Known pain points from their own READMEs: JSON configs are hard to debug, the event code is hardcoded, TBA schedules sometimes appear only hours before an event, and there's no Statbotics integration yet.

---

## 4. Scouting practice: what the app has to support

*(Common practice in FRC and FTC. Only ScoutingPASS's material was verified here.)*

- **Kinds of scouting:**
  - **Match / objective scouting:** counts, cycle times, auto path, endgame result. One scout per robot per match.
  - **Pit scouting:** drivetrain, mechanisms, weight, photos, auto routines, the team's own claims. Done once per team, before or at the event.
  - **Super / qualitative scouting:** one scout watches a whole alliance and rates driving, defense and reliability. Notes are subjective.
  - **Pre-scouting:** use historical data (OPR, EPA, prior events, video) before the event starts.
- **Objective vs subjective data:** record counts on taps, not with free-text estimates. Keep ratings on fixed 1–5 scales. Separate "what happened" from "opinion".
- **Data quality:** compare the summed scouted points for an alliance against the official score breakdown, and flag scouts whose data keeps diverging. This is a killer feature most apps lack.
- **Scout assignment:** a rotation schedule so scouts get breaks and no robot is missed, plus coverage tracking ("match 34, blue 2 not scouted").
- **Alliance selection:** a pick list with drag-to-rank, a do-not-pick list, tags (for example "strong defense", "fast cycles"), live crossing-out during selection, and alliance compatibility (mechanisms that complement each other, not just the top 3 by OPR).
- **Match strategy:** before each of your own matches, a sheet comparing partners and opponents, with a predicted score, each robot's role, and a whiteboard to draw plays.
- **Connectivity:** FRC venues usually ban teams' own Wi-Fi networks and hotspots, and cellular coverage in arenas is unreliable **(unverified for this season: check the current game manual's event rules)**. So the app must be **offline-first**, sync over **QR or cable**, and upload once a connection is available.
- **Differences between FRC and FTC:**
  - FRC is 3v3, FTC is 2v2.
  - FTC has leagues and league meets, and qualification is cumulative across meets.
  - FTC also has remote events (2020–21 seasons).
  - Team numbers overlap between programs, so every key must include the program: `frc:254` vs `ftc:254`.
  - Event codes differ: TBA uses `2026casj`, while the FIRST APIs take a season plus an event code.

---

## 5. Features for the stats hub

### Core (first version)
1. **One search for both programs:** type `254` and see FRC 254 and FTC 254 side by side. Team keys always include the program (`frc254`, `ftc254`).
2. **Team page:** season summary (rank, record, OPR / npOPR / EPA from every source we have), events attended, match history with score breakdowns, awards, and history across years.
3. **Event page:** rankings, schedule and results, alliances and playoff bracket, awards, and stats tables (OPR, component OPR, EPA) you can sort.
4. **Match page:** score breakdown per alliance, the prediction compared with the actual result, and a video link (TBA).
5. **Events list:** live, upcoming and recent, with filters by program, season, region and week.
6. **Favorites and "My Team" dashboard:** next match, current rank, recent results.

### Next
7. **Live mode:** auto-refreshing event pages (TBA webhooks for FRC, FTCScout `newMatches` subscription for FTC), plus alerts when a favorite team's match is coming up.
8. **Leaderboards and records:** top teams by EPA or OPR worldwide or by region, high-score records (FTCScout `tepRecords` / `matchRecords`, TBA insights).
9. **Compare teams:** 2–6 teams side by side, with charts of their metrics over the season.
10. **Advancement tracker:** FRC district points and regional pool, FTC advancement and league rankings, "who's qualified for Worlds".
11. **Our own metrics:** an EPA-style rating for FTC, schedule luck (how strong a team's partners and opponents were), rank projections from simulated remaining matches.
12. **Match predictions** for upcoming matches, using the blended rating.

### Nice to have
- Robot photos and reveal videos (TBA media), team socials.
- Event watch page (stream + live scores), similar to TBA GameDay.
- Data export (CSV) for your own team's strategy work.

### Compliance checklist
- Show "Event Data provided by *FIRST*", linked to `frc-events.firstinspires.org/services/API`, on every page that displays FIRST data, or on an About page.
- Show "Powered by The Blue Alliance" with a link back, and don't use TBA branding in our app's name.
- Credit FTCScout and Statbotics, and send a descriptive User-Agent to FTCScout.
- Never ship API keys inside the client. Don't scrape FTSee.

---

## 6. Suggested architecture

```
                      +-- TBA API v3 + webhooks  -----------+  (FRC: teams, events, matches, OPR, predictions)
                      +-- Statbotics API v3 ----------------+  (FRC: EPA)
[Backend + cache/DB] -+-- FTCScout REST/GraphQL + newMatches+  (FTC: teams, events, matches, OPR, live)
        |             +-- FIRST FRC/FTC Events APIs --------+  (fallback, leagues, advancement, awards)
        |  our metrics: FTC EPA, schedule luck, rank projections
        v
[Web app (responsive, installable PWA)]  — team / event / match / leaderboard pages
```

- **Main source for each program:** TBA for FRC, FTCScout for FTC. Both are already cleaned and include stats. The FIRST APIs fill gaps (FTC leagues, advancement) and serve as a fallback.
- **Backend:** caches every upstream response (respecting ETag, `Last-Modified` and `max-age`), keeps the keys, takes live pushes, and runs scheduled jobs to compute our own metrics.
- **Normalized model:** `Program → Season → Event → Match → AlliancePerformance → Team`, with each season's score breakdown kept as raw JSON plus normalized fields (auto, teleop/driver-controlled, endgame, fouls, total, non-penalty total). FTCScout's per-season stats types show how much this changes each year.
- **Stack (recommended):** TypeScript everywhere.
  - **Next.js** (or SvelteKit): server-rendered pages give fast loads and shareable links.
  - **Postgres:** Supabase or Neon.
  - **A worker** for polling, webhooks and metric jobs.
  - Deploy on Vercel + Supabase, or a single VPS with Docker.

---

## 6b. Keeping data fresh (verified in the FRC and FTC API docs, 2026-12-13)

**The FIRST APIs can't notify us of changes.** The FRC docs list webhooks as "COMING SOON" (unchanged since the docs were published in Feb 2024). The FTC docs don't mention webhooks at all. We have to ask, but each check can be very cheap:

| Mechanism | FRC API | FTC API |
|---|---|---|
| `Last-Modified` response header | ✅ | ✅ |
| `If-Modified-Since` → `304 Not Modified`, empty body if nothing changed | ✅ | ✅ |
| `FMS-OnlyModifiedSince` → returns **only the changed records** | ✅ | ✅ |
| Sending both headers at once | the request is rejected | (same rule, presumably) |
| Webhooks | "COMING SOON" | none |
| Documented rate limit | none given; accounts get "disabled for excessive traffic" | none given |
| How live is it? | Updates when FMS syncs, right after each score is shown. No sync during a match. | **Live in practice.** The docs still say "after the conclusion of the tournament", but that is outdated: FTCScout and FTSee both build their live match feeds on this API (see below). |

**How FTCScout keeps FTC live** (read from `ftc-scout/ftc-scout`, `packages/server/src/ftc-api/watch.ts`, `get-from-ftc-api.ts`, `db/loaders/load-all-matches.ts`):
- A long-running server loop runs once a minute:
  - **every minute:** matches for events *happening today* (start ≤ today ≤ end, in each event's own timezone)
  - **every 5 minutes:** awards for today's events
  - **hourly:** the events list and the full awards list
  - **daily:** teams, plus a full match reload for every event in the last month
  - **twice a day:** future events
  - **every 12 hours:** avatars
- Per event it calls `/{season}/schedule/{code}/qual/hybrid`, `/{season}/schedule/{code}/playoff/hybrid`, the score details, and the event's teams.
- Requests are throttled to **one per 250 ms** (about 4 per second). It doesn't use `If-Modified-Since`; it simply re-downloads and compares.
- Quirk they hit: *"Sometimes the api returns the html for a page if it doesn't have data."* Always parse JSON defensively.
- New matches are pushed to visitors through the GraphQL `newMatches` subscription. It also clears the cache for the affected event and team pages.
- FTSee also polls the FTC API for live events and refreshes everything else nightly.

**What this means for AllianceScope:** we can go to the FTC API directly, the same way they do, instead of relying on FTCScout. But a once-a-minute loop needs something that runs on a schedule, and Vercel functions only run when called. Options:
- refresh when someone views a live event page (described below)
- a free external scheduler (for example cron-job.org, which can run every minute) calling a protected `/api/sync` route
- later, a small always-on worker (Railway, Fly.io) if we outgrow those

**Sources that can push or stream changes:**
- **TBA webhooks** (FRC): match score, schedule updated, alliance selection, awards… signed with `X-TBA-HMAC`.
- **FTCScout GraphQL subscription `newMatches`** (FTC): a WebSocket connection. Vercel functions can't hold one open, but a visitor's browser can subscribe directly on a live event page.
- **TBA / FTCScout REST:** `ETag` + `If-None-Match` → `304`.

**Plan for Vercel:**
1. **Finished events, team histories, past seasons:** cache for a long time (a day to a week).
2. **Events happening now:** whenever someone opens the page and the data is more than about 30–60 seconds old, the server checks again with `If-Modified-Since` or `ETag`. If the answer is `304`, the cached copy is kept. This works without cron jobs. To remember the `Last-Modified` value and the data between requests, a small store is needed (Upstash Redis from the Vercel Marketplace, or Postgres).
3. **FRC push:** a TBA webhook calls `/api/webhooks/tba`. It verifies the HMAC signature, then runs `revalidateTag('frc-event:<key>')`, so pages update seconds after a score is posted.
4. **FTC live:** on a live event page, the browser subscribes to FTCScout's `newMatches` (or polls FTCScout every 30s), then refreshes.
5. **Nightly job** (Vercel Cron): recompute derived metrics (FTC EPA, schedule luck) and warm the caches for active events.

## 7. Open questions

1. **Stack:** Next.js + Postgres (recommended above), or do you have something you already know?
2. **First milestone:** which program to start with? FTC is in season now (December), and FRC 2027 kicks off in January.
3. **Hosting:** a managed service (Vercel + Supabase, free tiers), or your own server?
