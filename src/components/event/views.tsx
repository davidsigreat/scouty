import type { TeamId } from "@/lib/team-id";
import Link from "@/components/Link";
import { MatchTable } from "@/components/MatchTable";
import { matchRow } from "@/lib/event/match-row";
import { TeamAvatar } from "@/components/TeamAvatar";
import { Card, Empty, Stat, Table, Td, TeamLink, Th } from "@/components/ui";
import { buildBracket } from "@/lib/event/bracket";
import { EventChart } from "./EventChart";
import { EventTeamTable } from "./EventTeamTable";
import { starSeason } from "@/lib/event/stars";
import { combinesTeams, eventTabs } from "@/lib/event/tabs";
import { teamCols, teamRows, type TeamTableView } from "@/lib/event/team-table";
import type { NEvent, NMatch } from "@/lib/event/types";
import { fmt, precise, signed } from "@/lib/format";
import { BracketView } from "./Bracket";

const played = (m: NMatch) => m.redScore !== null && m.blueScore !== null;
const matchHref = (ev: NEvent, m: NMatch) => `${ev.basePath}/matches/${m.slug}`;
const withHref = (ev: NEvent, list: NMatch[]) => list.map((m) => matchRow(m, matchHref(ev, m)));
const quals = (ev: NEvent) => ev.matches.filter((m) => m.level === "qual");
const playoffs = (ev: NEvent) => ev.matches.filter((m) => m.level === "playoff");

const hasSos = (ev: NEvent) => ev.rankCols.some((c) => c.key === "sos");
const SOS_NOTE = "SOS is Strength of Schedule: how much stronger a team's opponents were than its partners, in points per match. Positive is harder than usual.";
const SosLink = () => (
  <Link href="/about#sos" className="text-sky-300 hover:underline">
    How it works
  </Link>
);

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
      <TeamLink program={ev.program} number={n} season={starSeason(ev)} /> {name && <span className="text-neutral-400">{name}</span>}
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
      <MatchTable program={ev.program} matches={withHref(ev, list)} bonusLabels={ev.bonusLabels} empty={ev.program === "ftc" && ev.notes[0] ? ev.notes[0] : "The qualification schedule hasn't been published yet."} />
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
                        <TeamLink program={ev.program} number={a.teams[0]} season={starSeason(ev)} className="font-semibold text-sky-300" />
                      </span>
                    </Td>
                    <Td>
                      <span className="inline-flex gap-3">
                        {a.teams.slice(1).map((t) => (
                          <span key={t} className="inline-flex items-center gap-1.5">
                            <TeamAvatar program={ev.program} number={t} />
                            <TeamLink program={ev.program} number={t} season={starSeason(ev)} />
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

/* ---------- Rankings and teams ---------- */

function TeamTable({ ev, view }: { ev: NEvent; view: TeamTableView }) {
  const cols = teamCols(ev, view);
  return <EventTeamTable program={ev.program} starSeason={starSeason(ev)} cols={cols} rows={teamRows(ev, cols, view)} initial={view === "teams" ? "team" : "rank"} />;
}

/** Once an event is over, its teams and rankings are one table, at both addresses. */
function CombinedView({ ev }: { ev: NEvent }) {
  return (
    <Card title={`Teams & rankings · ${new Set([...ev.teams.map((t) => t.number), ...ev.rankings.map((r) => r.team)]).size}`}>
      <TeamTable ev={ev} view="combined" />
      <RankNotes ev={ev} />
    </Card>
  );
}

function RankNotes({ ev }: { ev: NEvent }) {
  return (
    <div className="mt-3 space-y-3">
      {hasSos(ev) && (
        <p className="text-xs text-neutral-400">
          {SOS_NOTE} <SosLink />
        </p>
      )}
      <Notes ev={ev} />
    </div>
  );
}

export function RankingsView({ ev }: { ev: NEvent }) {
  if (combinesTeams(ev)) return <CombinedView ev={ev} />;
  const rankedSet = new Set(ev.rankings.map((r) => r.team));
  const unranked = ev.teams.filter((t) => !rankedSet.has(t.number));

  return (
    <Card title="Rankings">
      {ev.rankings.length ? <TeamTable ev={ev} view="rankings" /> : <Empty>No rankings yet: they appear after the first qualification matches.</Empty>}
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
      <RankNotes ev={ev} />
    </Card>
  );
}

export function TeamsView({ ev }: { ev: NEvent }) {
  if (combinesTeams(ev)) return <CombinedView ev={ev} />;
  return <Card title={`Teams · ${ev.teams.length}`}>{ev.teams.length ? <TeamTable ev={ev} view="teams" /> : <Empty>The team list hasn&apos;t been published yet.</Empty>}</Card>;
}

/* ---------- Awards ---------- */

/** "Student from team 254 (The Cheesy Poofs)" */
function StudentFrom({ ev, team, count }: { ev: NEvent; team: TeamId; count: number }) {
  const name = ev.teams.find((t) => t.number === team)?.name;
  return (
    <span className="text-neutral-400">
      {count > 1 ? `${count} students` : "Student"} from team <TeamLink program={ev.program} number={team} />
      {name && ` (${name})`}
    </span>
  );
}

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
                    {r.team && (r.students ? <StudentFrom ev={ev} team={r.team} count={r.students} /> : <TeamName ev={ev} n={r.team} />)}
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
        <p className="mt-3 text-xs text-neutral-500">AllianceScope doesn&apos;t show students&apos; names, only their team.</p>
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
    .filter((p): p is NonNullable<typeof p> => !!p);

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
                          <TeamLink program={ev.program} number={r.team} season={starSeason(ev)} />{" "}
                          <span className="text-neutral-400">{names.get(r.team)}</span>
                        </span>
                        <span title={precise(r.values[c.key], c.digits)} className="font-semibold tabular-nums">{fmt(r.values[c.key], c.digits)}</span>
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
      <SosInsights ev={ev} names={names} />
      <Notes ev={ev} />
    </div>
  );
}

/** The teams whose qualification schedules were hardest and easiest. */
function SosInsights({ ev, names }: { ev: NEvent; names: Map<TeamId, string> }) {
  const rows = ev.rankings.filter((r) => typeof r.values.sos === "number").sort((a, b) => b.values.sos! - a.values.sos!);
  if (rows.length < 10) return null;
  const list = (title: string, top: typeof rows) => (
    <Card title={title}>
      <ol className="space-y-1.5 text-sm">
        {top.map((r) => (
          <li key={r.team} className="flex justify-between gap-2">
            <span className="truncate">
              <TeamLink program={ev.program} number={r.team} season={starSeason(ev)} /> <span className="text-neutral-400">{names.get(r.team)}</span>
            </span>
            <span className="shrink-0 tabular-nums">
              <span className="text-neutral-500">Rank {r.rank}</span> <b title={precise(r.values.sos)} className="ml-2">{signed(r.values.sos)}</b>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
  return (
    <div className="space-y-2">
      <div className="grid gap-5 lg:grid-cols-2">
        {list("Hardest schedules (SOS)", rows.slice(0, 5))}
        {list("Easiest schedules (SOS)", rows.slice(-5).reverse())}
      </div>
      <p className="text-xs text-neutral-400">
        {SOS_NOTE} <SosLink />
      </p>
    </div>
  );
}
