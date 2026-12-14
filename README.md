# Scouty

FRC and FTC rankings, results and stats in one place. It's a free community project, built with Next.js and hosted on Vercel.

| Program | Source | Key needed |
|---|---|---|
| FRC | [The Blue Alliance](https://www.thebluealliance.com/apidocs) API v3 | `TBA_API_KEY` (free read key) |
| FRC EPA | [Statbotics](https://api.statbotics.io/docs) API v3 | none; optional, pages work without it |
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
3. Under **Settings → Environment Variables**, add `TBA_API_KEY` for Production and Preview.
4. Deploy. Use the Hobby (free) plan: it's for non-commercial projects, and all of our data sources are non-commercial too.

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

## How data stays fresh

There's no database yet. Every upstream call in `src/lib/` is a `"use cache"` function with a `cacheLife` profile:

- live data (matches, rankings, OPR): `minutes`, re-checked about once a minute
- event lists, team lists: `hours`
- team info, search index: `days`

Each function also sets a `cacheTag` (`frc-event:<key>`, `ftc-event:<season>:<code>`, `frc-team:<n>`, `ftc-team:<n>`), so a future webhook route (for example TBA webhooks) can call `revalidateTag()` to refresh a page immediately.

Live event pages also re-render in the browser every 60 seconds (`AutoRefresh`).

## Attribution

The footer links to FIRST, The Blue Alliance, FTCScout and Statbotics. Their terms ask for this, and none of the data may be used commercially.
