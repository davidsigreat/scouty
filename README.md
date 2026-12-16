# Scouty

FRC and FTC rankings, results and stats in one place. It's a free community project, built with Next.js and hosted on Vercel.

| Program | Source | Key needed |
|---|---|---|
| FRC | [The Blue Alliance](https://www.thebluealliance.com/apidocs) API v3 | `TBA_API_KEY` (free read key) |
| FRC EPA | [Statbotics](https://statbotics.popcornpenguins.com/docs/rest) API v3 (community mirror; statbotics.io is paused) | none; optional, pages work without it. Override with `STATBOTICS_API_URL` |
| FTC | [FTCScout](https://ftcscout.org/api) GraphQL + REST | none |

Research notes and design decisions are in [docs/research.md](docs/research.md).

## Run locally

```bash
npm install
cp .env.example .env.local   # then paste your TBA read key into it
npm run dev                  # http://localhost:3000
```

Without a TBA key, the FTC pages still work. The FRC pages show a notice explaining how to add the key.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, choose **Add New → Project**, import the repo, and keep the default Next.js settings.
3. Under **Settings → Environment Variables**, add `TBA_API_KEY` and `CONTACT_EMAIL` (shown on `/privacy`) for Production and Preview.
4. In the project's **Analytics** and **Speed Insights** tabs, enable each one. Query strings are removed before sending (`src/components/VercelMetrics.tsx`).
5. Deploy. Use the Hobby (free) plan: it's for non-commercial projects, and all of our data sources are non-commercial too.

## Pages

| Route | What |
|---|---|
| `/` | Events happening now and coming up, for both programs |
| `/search?q=` | Team number (shows both programs), team name or event name |
| `/frc/team/[number]?year=` | Team info, EPA, events with rank and result |
| `/frc/event/[key]` | Rankings with OPR + EPA, matches. Refreshes every 60s while live |
| `/frc/events?year=` | All events for a year, with a filter |
| `/ftc/team/[number]?season=` | Team info, season npOPR and world rank, events, awards |
| `/ftc/event/[season]/[code]` | Rankings with npOPR / auto / teleop OPR, matches, awards. Live refresh |
| `/ftc/events?season=` | All events for a season, with a filter |

## Public API

`/api/v1` is a read-only JSON API for other apps: no key, and callable from any site. It's documented on `/developers`.

- The routes are in `src/app/api/v1`, and everything they return is shaped in `src/lib/api/format.ts`. Other apps rely on those shapes, so add fields freely but don't rename or remove any without a `v2`.
- It uses the same cached loaders as the pages. The CDN also keeps responses for 1 to 60 minutes.
- The other routes under `/api` are for this site's own pages and can change at any time.

## How data stays fresh

There's no database yet. Every upstream call in `src/lib/` is a `"use cache: remote"` function (shared between server instances on Vercel) with a `cacheLife` profile:

- live data (matches, rankings, OPR): `minutes`, re-checked about once a minute
- event lists, team lists: `hours`
- team info, search index: `days`

Each function also sets a `cacheTag` (`frc-event:<key>`, `ftc-event:<season>:<code>`, `frc-team:<n>`, `ftc-team:<n>`), so a future webhook route (for example TBA webhooks) can call `revalidateTag()` to refresh a page immediately.

Live event pages also re-render in the browser every 60 seconds (`AutoRefresh`).

A team's next match (`src/lib/teams/next-match.ts`) is worked out per request from the cached event, so it adds no cache entries. Strength of Schedule (`src/lib/event/sos.ts`) is saved as part of the event.

## Attribution

The footer links to FIRST, The Blue Alliance, FTCScout and Statbotics. Their terms ask for this, and none of the data may be used commercially.

## Rules to keep

- **No revenue.** FIRST's API terms forbid any use that makes money: no ads, paid features or sponsors.
- **Keep the footer.** The data credits and the trademark notice must be on every page. Don't use FIRST logos.
- **No student names.** Only mentor and volunteer award winners are named (`ADULT_AWARDS` in `src/lib/event/frc.ts`, `awards()` in `src/lib/event/ftc.ts`).
- **Go easy on FTCScout.** `src/lib/http.ts` spaces requests about 550 ms apart per server instance.
- **Update `/privacy`** when adding accounts, ads or another outside service.
