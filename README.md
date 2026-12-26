# AllianceScope

Rankings, results and stats for *FIRST* Robotics Competition (FRC) and *FIRST* Tech Challenge (FTC) teams, in one place.

**[Open AllianceScope](https://alliancescope.app)** · [What the stats mean](https://alliancescope.app/about) · [API docs](https://alliancescope.app/developers)

Following both programs usually means using different sites for each one. AllianceScope has the same pages and tools for both. It is free, with no ads or accounts. It is not a scouting app, so it does not collect match data from your own scouts.

[![AllianceScope season recap for FRC 4270 in 2026, with its record, EPA, best event and awards](docs/images/recap.png)](https://alliancescope.app/frc/team/4270/recap?year=2026)

## What it does

- **Teams:** season record, EPA or OPR, every match event by event, win banners, a star for teams with a Worlds spot, and a season recap to share
- **Team lists:** sort and filter every team in a season, with numbers colored by percentile
- **Compare:** up to five teams on one chart over a season
- **Events:** results, rankings, awards, playoff brackets, FTC advancement points, Strength of Schedule, and a preview before the first score is in
- **Match prediction:** an estimated win chance for any two alliances
- **Finish odds:** where each team may finish at an event, from playing its remaining matches thousands of times
- **Alliance picks:** ranks the teams still available by what your alliance needs
- **My Teams:** star teams to keep them on your home page, with their next match
- **Worlds:** who has earned a spot at the *FIRST* Championship, where, and the FTC spots still open
- **Race to Worlds:** every FRC team by regional pool or district points, and how far it is from a spot
- **Regions:** top teams, upcoming events, recent winners and Worlds spots by state, province or country

Predictions are estimates based on EPA: Statbotics' for FRC, and AllianceScope's own for FTC. They cannot see things like defense or a broken robot.

## Feedback

If a number looks wrong, or you have an idea, please [open an issue](https://github.com/davidsigreat/alliancescope/issues) and include a link to the page. Scores come from the sources below, so a result that is also wrong there has to be corrected at the source. To ask for something to be removed, use the contact on the [privacy page](https://alliancescope.app/privacy).

## Where the data comes from

| Program | Source | Key needed |
|---|---|---|
| FRC events, results, rankings, awards, teams and logos (events from 2023 on) | [FRC Events API](https://frc-events.firstinspires.org/services/API) from *FIRST* | `FRC_API_USERNAME` and `FRC_API_KEY` (free) |
| FRC OPR, match videos and expected times, event lists, Worlds and district points, and older seasons | [The Blue Alliance](https://www.thebluealliance.com/apidocs) API v3 | `TBA_API_KEY` (free read key) |
| FRC EPA | [Statbotics](https://statbotics.popcornpenguins.com/docs/rest) API v3, through a community mirror | None |
| FTC teams, events, results, awards, logos and Worlds spots | [FTC Events API](https://ftc-events.firstinspires.org/services/API) from *FIRST* | `FTC_API_USERNAME` and `FTC_API_KEY` (free) |
| FTC OPR and world ranks, season records, match records, and the scores behind FTC EPA | [FTCScout](https://ftcscout.org/api) GraphQL | None |

AllianceScope would not be possible without the people behind these projects. The original event data is from [*FIRST*](https://www.firstinspires.org).

## Public API

`/api/v1` is a read-only JSON API that needs no key and can be called from any site. For example:

```bash
curl https://alliancescope.app/api/v1/frc/teams/4270
```

The [developer page](https://alliancescope.app/developers) lists every address.

## Run it locally

AllianceScope is built with Next.js, React, TypeScript and Tailwind CSS. You need Node.js 22.18 or later.

```bash
git clone https://github.com/davidsigreat/alliancescope.git
cd alliancescope
npm install
cp .env.example .env.local   # then paste your own TBA read key into it
npm run dev                  # http://localhost:3000
```

Without a TBA key, the FTC pages still work, and the FRC pages explain how to add one. The FTC Events API key is only needed for the FTC Worlds list. Run `npm test` for the tests and `npm run lint` for the linter.

## How it works

| Folder | What is in it |
|---|---|
| `src/app` | Pages and API routes |
| `src/components` | Interface components |
| `src/lib` | Data loading, stats, predictions and their tests |

- **No database.** Responses from the data sources are saved in a shared cache (`"use cache: remote"`). How long depends on the event's dates: about a minute while scores may be changing, and weeks once an event is long over. See `src/lib/ftc-life.ts`.
- **Events** are only downloaded and saved again when *FIRST*'s schedule, scores or awards change. A small copy with a `stamp` of those is checked every minute while an event is on. See `src/lib/frc-first.ts` and `src/lib/ftc-first.ts`.
- **FRC data from *FIRST*** is turned into The Blue Alliance's shapes in `src/lib/frc-convert.ts`, which keeps match addresses the same. The Blue Alliance also stands in when *FIRST* doesn't answer or its key isn't set.
- **Event pages** are made from that saved data on each visit. Saving the pages themselves cost much more than it saved, because crawlers open each old page about once.
- **Large lists** that many pages read are also kept in memory for 10 minutes (`MEMORY_LIFE`), since reading a saved copy costs by its size.
- **Live events** refresh in the browser every 60 seconds.
- **API responses** are shaped in `src/lib/api/format.ts`. Other apps rely on them, so fields can be added but not renamed or removed without a `v2`. Other routes under `/api` are for the site itself and can change at any time.
- **Worlds spots** are worked out in `src/lib/worlds/build.ts`. FTC declines aren't published, so before Worlds the FTC list shows who earned a spot, not who accepted it.
- **The FRC race to Worlds** (`src/lib/race`) needs the number of spots, which *FIRST* posts every December. Add the new season to `rules.ts` once a year.
- **FTC EPA, world ranks and season records** are worked out in `src/lib/ftc-epa`, from FTCScout's list of every event of the season. The first load takes about a minute and predictions wait for it. After that it updates about hourly. Once a year, after the season ends, run `node scripts/ftc-last-season.mjs <season>` so the next one starts from it.
- **Finish odds** are in `src/lib/prep/simulate.ts`.
- **Strength of Schedule** is in `src/lib/event/sos.ts`, and win chances are in `src/lib/prep/predict.ts`.

[docs/research.md](docs/research.md) has the early research notes from before AllianceScope was built. Some of its plans have changed since then.

### Deploying

Import the repo in Vercel with the default Next.js settings, then set `TBA_API_KEY`, `FRC_API_USERNAME`, `FRC_API_KEY`, `FTC_API_USERNAME`, `FTC_API_KEY` and `CONTACT_EMAIL` (shown publicly on `/privacy`) as environment variables.

### Rules to keep

- **No revenue.** The data sources are for non-commercial use: no ads, paid features or sponsors.
- **Keep the footer.** The data credits and trademark notice must be on every page. Use *FIRST* logos only on the win banners; they belong to *FIRST* and are not covered by the MIT License. The banners' font, Archivo, has its own license in `src/components/teams/banner/OFL.txt`.
- **No student names.** Only mentor and volunteer award winners are named.
- **Go easy on FTCScout.** Use it only for what *FIRST* doesn't publish, and keep pages working when it's down. `src/lib/http.ts` spaces out requests to stay within its limit.
- **Update `/privacy`** when adding accounts or another outside service.

## License

AllianceScope's code is under the [MIT License](LICENSE). The license does not cover the data, which belongs to its sources and has its own terms, including non-commercial use.

## Notice

AllianceScope is a community project and is not affiliated with or endorsed by *FIRST*. *FIRST*®, *FIRST*® Robotics Competition, FRC®, *FIRST*® Tech Challenge and FTC® are registered trademarks of *FIRST*® ([www.firstinspires.org](https://www.firstinspires.org)), which is not overseeing, involved with, or responsible for this activity, product, or service.
