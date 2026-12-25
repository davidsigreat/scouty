import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/lib/site";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";

export const metadata: Metadata = {
  title: "API for developers",
  description: "Use AllianceScope's FRC and FTC events, matches, rankings and team stats in your own app.",
};

const link = "text-sky-300 hover:underline";

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={link}>
    {children}
  </a>
);

const C = ({ children }: { children: ReactNode }) => <code className="rounded bg-white/10 px-1 py-0.5 text-[0.85em] text-neutral-100">{children}</code>;

const Code = ({ children }: { children: string }) => (
  <pre className="overflow-x-auto rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-neutral-200">{children}</pre>
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-neutral-100">{title}</h2>
      <div className="mt-1 space-y-2">{children}</div>
    </section>
  );
}

type Endpoint = { path: string; example: string; about: ReactNode };

const ENDPOINTS: { title: string; list: Endpoint[] }[] = [
  {
    title: "Events",
    list: [
      {
        path: "/{program}/events",
        example: "/frc/events?season=2026&region=hawaii",
        about: (
          <>
            A season&apos;s events by date. Optional: <C>season</C>, <C>region</C> (such as <C>usa</C> or <C>hawaii</C>), <C>type</C> (a code such as{" "}
            <C>RG</C> or <C>LM</C>), <C>status</C> (<C>upcoming</C>, <C>live</C> or <C>past</C>), <C>q</C>, <C>limit</C> (up to 500, normally 100) and{" "}
            <C>offset</C>.
          </>
        ),
      },
      { path: "/{program}/events/{id}", example: "/frc/events/2026hiho", about: "Everything about one event: teams, rankings, matches, alliances and awards." },
      {
        path: "/{program}/events/{id}/{part}",
        example: "/frc/events/2026hiho/rankings",
        about: (
          <>
            Just one part: <C>teams</C>, <C>matches</C>, <C>rankings</C>, <C>alliances</C> or <C>awards</C>.
          </>
        ),
      },
      {
        path: "/{program}/events/{id}/matches/{match}",
        example: "/frc/events/2026hiho/matches/qm1",
        about: "One match, with its time, the full scoring breakdown for that year's game and, for FRC, Statbotics' prediction from before it was played.",
      },
    ],
  },
  {
    title: "Predictions and suggestions",
    list: [
      {
        path: "/{program}/predict",
        example: "/frc/predict?red=254,1678,971&blue=359,4270,2443",
        about: (
          <>
            Who would win between any two alliances, from their EPA in the latest season. Required: <C>red</C> and <C>blue</C>, with 3 teams each for FRC or 2 for FTC.{" "}
            <C>redWinChance</C> goes from 0 to 1, and is <C>null</C> if a team has no stats yet.
          </>
        ),
      },
      {
        path: "/{program}/events/{id}/predictions",
        example: "/frc/events/2026hiho/predictions",
        about: "The same for every match at an event that has no score yet. The list is empty once the event is over.",
      },
      {
        path: "/{program}/events/{id}/suggestions",
        example: "/frc/events/2026hiho/suggestions?alliance=4270&taken=359,11019",
        about: (
          <>
            Alliance partners to pick, best first. Optional: <C>alliance</C> (your team, then anyone you&apos;ve picked), <C>taken</C> (teams on other
            alliances) and <C>sort</C> (<C>fit</C>, <C>total</C>, <C>auto</C>, <C>teleop</C> or <C>endgame</C>). <C>fit</C> counts your alliance&apos;s{" "}
            <C>weakestPart</C> twice. <C>selectionOpen</C> says whether alliances are still to be picked.
          </>
        ),
      },
    ],
  },
  {
    title: "Teams",
    list: [
      {
        path: "/{program}/teams",
        example: "/frc/teams?season=2026&country=USA&state=HI",
        about: (
          <>
            Teams with their stats, best first, 50 at a time. Optional: <C>season</C>, <C>country</C>, <C>state</C>, <C>district</C> (FRC only), <C>sort</C>,{" "}
            <C>dir=asc</C> and <C>offset</C>. FRC uses names and postal codes (<C>USA</C>, <C>HI</C>); FTC uses region codes (<C>US</C>, <C>USHI</C>). Each FTC
            row is a team&apos;s result at one event, so a team can appear more than once.
          </>
        ),
      },
      {
        path: "/{program}/teams/{number}",
        example: "/ftc/teams/22536",
        about: (
          <>
            A team&apos;s name, record and rating (EPA for FRC, best npOPR for FTC). Optional: <C>season</C>. Without it you get the current season, or the one
            before if the team hasn&apos;t played yet.
          </>
        ),
      },
      {
        path: "/{program}/teams/{number}/{part}",
        example: "/frc/teams/254/matches?season=2026",
        about: (
          <>
            <C>events</C>, <C>matches</C>, or <C>history</C> (how its rating changed). Optional: <C>season</C>, normally the current one.
          </>
        ),
      },
      {
        path: "/{program}/teams/{number}/logo",
        example: "/frc/teams/254/logo",
        about: (
          <>
            The team&apos;s logo, to use as an image&apos;s <C>src</C>. FRC logos are 40×40 PNGs, and FTC ones redirect to FTCScout. Teams without one give a
            404.
          </>
        ),
      },
      {
        path: "/{program}/stats",
        example: "/ftc/stats?season=2025",
        about: (
          <>
            What the keys in a team list&apos;s <C>stats</C> mean, and which ones you can sort by. They change with each year&apos;s game.
          </>
        ),
      },
    ],
  },
  {
    title: "Search",
    list: [
      {
        path: "/search",
        example: "/search?type=frc-events&q=hawaii",
        about: (
          <>
            Find teams or events by name. Required: <C>type</C> (<C>frc-teams</C>, <C>ftc-teams</C>, <C>frc-events</C> or <C>ftc-events</C>) and <C>q</C>. For the
            next page, send <C>next</C> back as <C>cursor</C>.
          </>
        ),
      },
    ],
  },
];

export default function Page() {
  const base = `${SITE_URL ?? "http://localhost:3000"}/api/v1`;
  return (
    <article className="mx-auto max-w-2xl space-y-7 text-neutral-300">
      <header>
        <h1 className="text-2xl font-bold text-neutral-50 sm:text-3xl">AllianceScope API</h1>
        <p className="mt-2">
          Use AllianceScope&apos;s events, matches, rankings and team stats in your own app. It&apos;s read-only JSON, needs no key, and can be called from a server, a
          script or a web page on any site.
        </p>
      </header>

      <Section title="Getting started">
        <p>Every address starts with:</p>
        <Code>{base}</Code>
        <Code>{`const res = await fetch("${base}/frc/teams/254?season=2026");
if (!res.ok) throw new Error((await res.json()).error.message);
const team = await res.json();
console.log(team.name, team.rating?.value);`}</Code>
      </Section>

      <Section title="The basics">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <C>{"{program}"}</C> is <C>frc</C> or <C>ftc</C>.
          </li>
          <li>
            <C>season</C> is the year for FRC, and the year the season starts for FTC (<C>2025</C> is 2025–26).
          </li>
          <li>
            An event&apos;s <C>id</C> is its season followed by its code, such as <C>2026hiho</C> or <C>2025USHICMP</C>.
          </li>
          <li>
            Lists come as <C>data</C>. If a list has more pages, <C>next</C> is the <C>offset</C> to ask for next, and it&apos;s <C>null</C> on the last page.
          </li>
          <li>
            A value that isn&apos;t known is <C>null</C>. A match without a score has <C>score: null</C>.
          </li>
          <li>
            Team numbers are numbers, except extra robots at offseason events, which are text such as <C>&quot;4414B&quot;</C>.
          </li>
        </ul>
      </Section>

      {ENDPOINTS.map(({ title, list }) => (
        <Section key={title} title={title}>
          <dl className="space-y-4">
            {list.map((e) => (
              <div key={e.path}>
                <dt className="break-words font-mono text-sm text-neutral-100">GET {e.path}</dt>
                <dd className="mt-1 space-y-1 text-sm">
                  <p>{e.about}</p>
                  <p className="break-words">
                    Try it:{" "}
                    <a href={`/api/v1${e.example}`} className={link}>
                      {e.example}
                    </a>
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      ))}

      <Section title="Scores, times and videos">
        <p>
          Each alliance in a match has <C>points</C>, which splits its score and adds up to it:
        </p>
        <Code>{`"red": {
  "score": 228,
  "points": { "auto": 33, "teleop": 139, "endgame": 56, "fouls": 0, "other": 0 }
}`}</Code>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <C>endgame</C> is <C>null</C> when the source doesn&apos;t separate it, as in FTC since 2024–25. It&apos;s then included in <C>teleop</C>.
          </li>
          <li>
            <C>other</C> is anything counted outside those parts, such as FRC 2023&apos;s links.
          </li>
          <li>
            <C>points</C> is <C>null</C> when there&apos;s no split, as in FRC before 2015 and at some offseason events.
          </li>
          <li>
            <C>time</C> is in UTC. <C>timeType</C> says whether it&apos;s <C>actual</C>, <C>predicted</C> (a live estimate, FRC only) or <C>scheduled</C>.
          </li>
          <li>
            <C>videos</C> has an FRC match&apos;s recordings. It&apos;s always empty for FTC, because our source has no match videos. An FTC event&apos;s{" "}
            <C>streams</C> may have its livestream.
          </li>
        </ul>
      </Section>

      <Section title="Errors">
        <p>Errors have a matching HTTP status and this body:</p>
        <Code>{`{ "error": { "code": "not_found", "message": "No such team." } }`}</Code>
        <p>
          The codes are <C>bad_request</C> (400), <C>not_found</C> (404), <C>source_unavailable</C> (502, try again in a minute) and <C>not_configured</C> (503).
        </p>
      </Section>

      <Section title="Please">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="text-neutral-100">Don&apos;t poll faster than once a minute.</strong> Live events update about that often, so asking more often
            returns the same data.
          </li>
          <li>
            <strong className="text-neutral-100">Keep it non-commercial and credit the sources.</strong> The data comes from{" "}
            <Ext href="https://www.firstinspires.org">FIRST</Ext>, <Ext href="https://www.thebluealliance.com">The Blue Alliance</Ext>,{" "}
            <Ext href={STATBOTICS_SITE}>Statbotics</Ext> and <Ext href="https://ftcscout.org">FTCScout</Ext>, and their terms apply to your app too.
          </li>
          <li>
            Use only addresses under <C>/api/v1</C>. Others under <C>/api</C> are for this site and can change at any time.
          </li>
        </ul>
      </Section>
    </article>
  );
}
