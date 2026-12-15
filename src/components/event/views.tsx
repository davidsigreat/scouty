import type { TeamId } from "@/lib/team-id";
import Link from "next/link";
import { MatchTable } from "@/components/MatchTable";
import { matchRow } from "@/lib/event/match-row";
import { TeamAvatar } from "@/components/TeamAvatar";
import { Card, Empty, Stat, Table, Td, TeamLink, Th } from "@/components/ui";
import { buildBracket } from "@/lib/event/bracket";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { cutoffsOf, tierOf } from "@/lib/percentile";
import { EventChart } from "./EventChart";
import { eventTabs } from "@/lib/event/tabs";
import type { NEvent, NMatch } from "@/lib/event/types";
import { fmt } from "@/lib/format";
import { BracketView } from "./Bracket";

const played = (m: NMatch) => m.redScore !== null && m.blueScore !== null;
const matchHref = (ev: NEvent, m: NMatch) => `${ev.basePath}/matches/${m.slug}`;
const withHref = (ev: NEvent, list: NMatch[]) => list.map((m) => matchRow(m, matchHref(ev, m)));
const quals = (ev: NEvent) => ev.matches.filter((m) => m.level === "qual");
const playoffs = (ev: NEvent) => ev.matches.filter((m) => m.level === "playoff");

function Notes({ ev }: { ev: NEvent }) {
  if (!ev.notes.length) return null;
  return (
    <ul className="space-y-1 text-xs text-neutral-500">
      {ev.notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}

function TeamName({ ev, n }: { ev: NEvent; n: TeamId }) {
  const name = ev.teams.find((t) => t.number === n)?.name;
  return (
    <>
      <TeamLink program={ev.program} number={n} /> {name && <span className="text-neutral-400">{name}</span>}
    </>
  );
}

/* ---------- Results ---------- */

/** For types that never have matches (kickoffs, workshops...). */
export function AboutView({ ev }: { ev: NEvent }) {
  return (
    <Card>
      <Empty>No matches are played at this type of event ({ev.kind.label}), so there are no results to show.</Empty>
    </Card>
  );
}

export function QualsView({ ev }: { ev: NEvent }) {
  if (eventTabs(ev)[0] === "about") return <AboutView ev={ev} />;
  const list = quals(ev);
  const done = list.filter(played).length;
  return (
    <Card title={`Qualification matches${list.length ? ` · ${done}/${list.length} played` : ""}`}>
      <MatchTable program={ev.program} matches={withHref(ev, list)} bonusLabels={ev.bonusLabels} empty="The qualification schedule hasn't been published yet." />
      {ev.preview && (
        <p className="mt-2 text-sm">
          <Link href={ev.basePath} className="text-sky-300 hover:underline">
            Preview: how these teams have done so far →
          </Link>
        </p>
      )}
    </Card>
  );
}

export function PlayoffsView({ ev }: { ev: NEvent }) {
  const list = playoffs(ev);
  const bracket = buildBracket(ev.matches, ev.alliances);
  return (
    <div className="space-y-5">
      <Card title="Alliances">
        {ev.alliances.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Alliance</Th>
                <Th>Captain</Th>
                <Th>Picks</Th>
                {ev.alliances.some((a) => a.backup) && <Th>Backup</Th>}
                <Th right>W-L</Th>
                <Th>Result</Th>
              </tr>
            </thead>
            <tbody>
              {ev.alliances.map((a) => {
                const o = bracket?.outcomes[`#${a.seed}`];
                return (
                  <tr key={a.seed} className="hover:bg-white/[0.03]">
                    <Td className="font-semibold">{a.name}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5">
                        <TeamAvatar program={ev.program} number={a.teams[0]} />
                        <TeamLink program={ev.program} number={a.teams[0]} className="font-semibold text-sky-300" />
                      </span>
                    </Td>
                    <Td>
                      <span className="inline-flex gap-3">
                        {a.teams.slice(1).map((t) => (
                          <span key={t} className="inline-flex items-center gap-1.5">
                            <TeamAvatar program={ev.program} number={t} />
                            <TeamLink program={ev.program} number={t} />
                          </span>
                        ))}
                      </span>
                    </Td>
                    {ev.alliances.some((x) => x.backup) && (
                      <Td>{a.backup && <TeamLink program={ev.program} number={a.backup} />}</Td>
                    )}
                    <Td right>{o ? `${o.wins}-${o.losses}` : "–"}</Td>
                    <Td
                      className={
                        o?.status === "Winner" ? "font-semibold text-amber-300" : o?.status === "Finalist" ? "text-neutral-200" : "text-neutral-400"
                      }
                    >
                      {o?.status ?? "–"}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : (
          <Empty>Alliances haven&apos;t been selected yet.</Empty>
        )}
      </Card>
      <Card title="Playoff matches">
        <MatchTable
          program={ev.program}
          matches={list.map((m) => ({
            ...matchRow(m, matchHref(ev, m)),
            group: m.finalsLevel ? "Finals" : "Playoffs",
            note: m.seriesLabel && !m.label.startsWith("M") ? m.seriesLabel : undefined,
          }))}
          empty="No playoff matches yet."
        />
      </Card>
    </div>
  );
}

export function BracketTab({ ev }: { ev: NEvent }) {
  const bracket = buildBracket(ev.matches, ev.alliances);
  return (
    <Card title={bracket ? (bracket.doubleElim ? "Double-elimination bracket" : "Playoff bracket") : "Playoff bracket"}>
      {bracket ? (
        <BracketView bracket={bracket} program={ev.program} basePath={ev.basePath} />
      ) : (
        <Empty>The bracket appears once playoff matches are scheduled.</Empty>
      )}
    </Card>
  );
}

/* ---------- Rankings ---------- */

export function RankingsView({ ev }: { ev: NEvent }) {
  const rankedSet = new Set(ev.rankings.map((r) => r.team));
  const unranked = ev.teams.filter((t) => !rankedSet.has(t.number));
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));
  // Color the "leader" columns by how each team compares with the others here.
  const cutoffs = Object.fromEntries(ev.rankCols.filter((c) => c.leader).map((c) => [c.key, cutoffsOf(ev.rankings.map((r) => r.values[c.key]))]));

  return (
    <Card title="Rankings">
      {Object.values(cutoffs).some(Boolean) && (
        <div className="mb-3">
          <PercentileKey note="among teams at this event" />
        </div>
      )}
      {ev.rankings.length ? (
        <Table>
          <thead>
            <tr>
              <Th right>#</Th>
              <Th pin>Team</Th>
              <Th right>W-L-T</Th>
              {ev.rankCols.map((c) => (
                <Th key={c.key} right>
                  {c.label}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ev.rankings.map((r) => (
              <tr key={r.team} className="hover:bg-white/[0.03]">
                <Td right className="font-semibold">
                  {r.rank}
                </Td>
                <Td pin>
                  <TeamAvatar program={ev.program} number={r.team} className="mr-1.5" />
                  <TeamLink program={ev.program} number={r.team} />{" "}
                  <span className="text-neutral-400">{names.get(r.team)}</span>
                </Td>
                <Td right>{r.record ?? "–"}</Td>
                {ev.rankCols.map((c) => {
                  const v = r.values[c.key];
                  return (
                    <Td key={c.key} right className={c.leader ? "font-medium" : ""}>
                      <Tinted tier={tierOf(v, cutoffs[c.key])}>{fmt(v, c.digits)}</Tinted>
                    </Td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>No rankings yet: they appear after the first qualification matches.</Empty>
      )}
      {ev.rankings.length > 0 && unranked.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1 text-xs font-semibold text-neutral-300">Not ranked ({unranked.length})</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {unranked.map((t) => (
              <span key={t.number}>
                <TeamName ev={ev} n={t.number} />
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="mt-3">
        <Notes ev={ev} />
      </div>
    </Card>
  );
}

/* ---------- Awards ---------- */

export function AwardsView({ ev }: { ev: NEvent }) {
  return (
    <Card title="Awards">
      {ev.awards.length ? (
        <ul className="divide-y divide-white/5">
          {ev.awards.map((a) => (
            <li key={a.name} className="grid gap-1 py-2 sm:grid-cols-[minmax(0,18rem)_1fr] sm:gap-4">
              <span className="font-medium text-neutral-200">{a.name}</span>
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {a.recipients.map((r, i) => (
                  <span key={i}>
                    {r.person && <span className="text-neutral-100">{r.person}</span>}
                    {r.person && r.team && <span className="text-neutral-500"> · </span>}
                    {r.team && <TeamName ev={ev} n={r.team} />}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No awards have been posted for this event yet.</Empty>
      )}
      {ev.awards.length > 0 && (
        <p className="mt-3 text-xs text-neutral-500">For student awards, only the team is shown.</p>
      )}
    </Card>
  );
}

/* ---------- Teams ---------- */

export function TeamsView({ ev }: { ev: NEvent }) {
  const rank = new Map(ev.rankings.map((r) => [r.team, r.rank]));
  const lead = ev.rankCols.find((c) => c.leader);
  const leadVal = new Map(ev.rankings.map((r) => [r.team, lead ? r.values[lead.key] : null]));
  const seed = new Map(ev.alliances.flatMap((a) => [...a.teams, ...(a.backup ? [a.backup] : [])].map((t) => [t, a.seed] as const)));
  const awardCount = new Map<TeamId, number>();
  for (const a of ev.awards) for (const r of a.recipients) if (r.team) awardCount.set(r.team, (awardCount.get(r.team) ?? 0) + 1);

  return (
    <Card title={`Teams · ${ev.teams.length}`}>
      {ev.teams.length ? (
        <Table>
          <thead>
            <tr>
              <Th pin>Team</Th>
              <Th>Location</Th>
              <Th right>Rookie</Th>
              <Th right>Rank</Th>
              {lead && <Th right>{lead.label}</Th>}
              <Th right>Alliance</Th>
              <Th right>Awards</Th>
            </tr>
          </thead>
          <tbody>
            {ev.teams.map((t) => (
              <tr key={t.number} className="hover:bg-white/[0.03]">
                <Td pin>
                  <TeamAvatar program={ev.program} number={t.number} className="mr-1.5" />
                  <TeamName ev={ev} n={t.number} />
                </Td>
                <Td className="text-neutral-400">{t.location}</Td>
                <Td right className="text-neutral-400">
                  {t.rookieYear ?? "–"}
                </Td>
                <Td right>{rank.get(t.number) ?? "–"}</Td>
                {lead && <Td right>{fmt(leadVal.get(t.number), lead.digits)}</Td>}
                <Td right>{seed.has(t.number) ? `#${seed.get(t.number)}` : "–"}</Td>
                <Td right>{awardCount.get(t.number) ?? "–"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <Empty>The team list hasn&apos;t been published yet.</Empty>
      )}
    </Card>
  );
}

/* ---------- Insights ---------- */

type Side = { m: NMatch; color: "red" | "blue"; score: number; teams: TeamId[] };

function sides(list: NMatch[]): Side[] {
  return list.filter(played).flatMap((m) => [
    { m, color: "red" as const, score: m.redScore!, teams: m.red },
    { m, color: "blue" as const, score: m.blueScore!, teams: m.blue },
  ]);
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

function MatchRef({ ev, side }: { ev: NEvent; side: Side }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Link href={matchHref(ev, side.m)} className="w-14 font-medium text-neutral-300 hover:text-sky-300 hover:underline">{side.m.label}</Link>
      <span className={side.color === "red" ? "text-red-300" : "text-sky-300"}>
        {side.teams.map((t) => (
          <TeamLink key={t} program={ev.program} number={t} className="mr-2 text-inherit" />
        ))}
      </span>
    </span>
  );
}

export function InsightsView({ ev }: { ev: NEvent }) {
  return (
    <div className="space-y-5">
      {ev.chart && !ev.preview && (
        <Card title="Team strengths">
          <EventChart chart={ev.chart} program={ev.program} />
        </Card>
      )}
      <MatchInsights ev={ev} />
    </div>
  );
}

function MatchInsights({ ev }: { ev: NEvent }) {
  const q = quals(ev).filter(played);
  const all = ev.matches.filter(played);
  if (!all.length) {
    return (
      <Card title="Insights">
        <Empty>Insights appear once matches have been played.</Empty>
      </Card>
    );
  }

  const qSides = sides(q);
  const allSides = sides(all);
  const redWins = q.filter((m) => m.redScore! > m.blueScore!).length;
  const blueWins = q.filter((m) => m.blueScore! > m.redScore!).length;
  const ties = q.length - redWins - blueWins;
  const margins = all
    .map((m) => ({ m, margin: Math.abs(m.redScore! - m.blueScore!) }))
    .sort((a, b) => a.margin - b.margin);
  const highest = [...allSides].sort((a, b) => b.score - a.score).slice(0, 5);
  const closest = margins.slice(0, 5);
  const blowouts = [...margins].reverse().slice(0, 3);
  const hasParts = qSides.some((s) => (s.color === "red" ? s.m.redParts : s.m.blueParts));
  const parts = qSides
    .map((s) => (s.color === "red" ? s.m.redParts : s.m.blueParts))
    .filter((p): p is { auto: number; teleop: number } => !!p);

  const playoffSides = sides(playoffs(ev));
  const leaders = ev.rankCols.filter((c) => c.leader);
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Matches played" value={all.length} sub={`${q.length} quals · ${all.length - q.length} playoffs`} />
        <Stat label="Avg alliance score (quals)" value={fmt(avg(qSides.map((s) => s.score)))} />
        <Stat
          label="Avg alliance score (playoffs)"
          value={playoffSides.length ? fmt(avg(playoffSides.map((s) => s.score))) : "–"}
        />
        <Stat label="High score" value={highest[0]?.score ?? "–"} sub={highest[0] ? highest[0].m.label : undefined} />
        <Stat label="Avg margin" value={fmt(avg(margins.map((x) => x.margin)))} />
        <Stat
          label="Red vs blue (quals)"
          value={
            <>
              <span className="text-red-300">{redWins}</span>
              <span className="text-neutral-500"> – </span>
              <span className="text-sky-300">{blueWins}</span>
            </>
          }
          sub={ties ? `${ties} tie${ties > 1 ? "s" : ""}` : undefined}
        />
        {hasParts && (
          <>
            <Stat label="Avg auto (quals)" value={fmt(avg(parts.map((p) => p.auto)))} />
            <Stat label="Avg teleop (quals)" value={fmt(avg(parts.map((p) => p.teleop)))} />
          </>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Highest scores">
          <ol className="space-y-1.5 text-sm">
            {highest.map((s) => (
              <li key={`${s.m.key}-${s.color}`} className="flex items-center justify-between gap-3">
                <MatchRef ev={ev} side={s} />
                <span className="font-semibold tabular-nums">{s.score}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Closest matches">
          <ol className="space-y-1.5 text-sm">
            {closest.map(({ m, margin }) => (
              <li key={m.key} className="flex items-center justify-between gap-3">
                <Link href={matchHref(ev, m)} className="w-14 font-medium text-neutral-300 hover:text-sky-300 hover:underline">{m.label}</Link>
                <span className="flex-1 tabular-nums">
                  <span className="text-red-300">{m.redScore}</span>
                  <span className="text-neutral-500"> – </span>
                  <span className="text-sky-300">{m.blueScore}</span>
                </span>
                <span className="text-neutral-400">{margin === 0 ? "tie" : `by ${margin}`}</span>
              </li>
            ))}
          </ol>
          <h3 className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wider text-neutral-400">Biggest wins</h3>
          <ol className="space-y-1.5 text-sm">
            {blowouts.map(({ m, margin }) => (
              <li key={m.key} className="flex items-center justify-between gap-3">
                <Link href={matchHref(ev, m)} className="w-14 font-medium text-neutral-300 hover:text-sky-300 hover:underline">{m.label}</Link>
                <span className="flex-1 tabular-nums">
                  <span className="text-red-300">{m.redScore}</span>
                  <span className="text-neutral-500"> – </span>
                  <span className="text-sky-300">{m.blueScore}</span>
                </span>
                <span className="text-neutral-400">by {margin}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {leaders.length > 0 && ev.rankings.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {leaders.map((c) => {
            const top = ev.rankings
              .filter((r) => r.values[c.key] !== null)
              .sort((a, b) => b.values[c.key]! - a.values[c.key]!)
              .slice(0, 5);
            const max = top[0]?.values[c.key] ?? 0;
            return (
              <Card key={c.key} title={`Top ${c.label}`}>
                <ol className="space-y-1.5 text-sm">
                  {top.map((r) => (
                    <li key={r.team} className="space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="truncate">
                          <TeamLink program={ev.program} number={r.team} />{" "}
                          <span className="text-neutral-400">{names.get(r.team)}</span>
                        </span>
                        <span className="font-semibold tabular-nums">{fmt(r.values[c.key], c.digits)}</span>
                      </div>
                      <div className="h-1 rounded bg-white/5">
                        <div
                          className="h-1 rounded bg-sky-400/70"
                          style={{ width: `${max > 0 ? Math.max(0, (r.values[c.key]! / max) * 100) : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            );
          })}
        </div>
      )}
      <Notes ev={ev} />
    </div>
  );
}
