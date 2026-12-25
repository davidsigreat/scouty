import { Place } from "@/components/Place";
import { teamNumberOf } from "@/lib/team-id";
import Link from "@/components/Link";
import { MatchTable } from "@/components/MatchTable";
import { TeamNextMatch } from "@/components/teams/NextMatch";
import { eventIdFromHref } from "@/lib/api/format";
import { matchRow } from "@/lib/event/match-row";
import { sosRank } from "@/lib/event/sos";
import { teamsToPlay } from "@/lib/event/to-play";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { LiveBadge } from "@/components/ui";
import { dateRange, precise, signed } from "@/lib/format";
import { allianceAward } from "@/lib/event/awards";
import type { NEvent, NMatch } from "@/lib/event/types";

/**
 * One event on a team page: the team's rank, record, alliance and awards on the left, and every
 * match it played there on the right (qualifications, playoffs, finals).
 */
export function TeamEventCard({ ev, team, status }: { ev: NEvent; team: number; status?: string }) {
  const mine = ev.matches.filter((m) => m.red.includes(team) || m.blue.includes(team)).sort((a, b) => a.order - b.order);
  const sosOf = ev.rankings.map((r) => r.values.sos);
  const ranking = ev.rankings.find((r) => r.team === team);
  const sos = ranking?.values.sos ?? null;
  const alliance = ev.alliances.find((a) => a.teams.includes(team) || a.backup === team);
  const awards = ev.awards.filter((a) => a.recipients.some((r) => r.team === team)).map((a) => a.name);
  const won = awards.some((a) => allianceAward(a) === "winner");
  const finalist = !won && awards.some((a) => allianceAward(a) === "finalist");

  // Record over every played match (qualifications and playoffs). Surrogate matches count, like
  // in the season record, but not in the "quals" record, which is the official one.
  let w = 0, l = 0, t = 0;
  for (const m of mine) {
    if (m.redScore === null || m.blueScore === null) continue;
    const [us, them] = m.red.includes(team) ? [m.redScore, m.blueScore] : [m.blueScore, m.redScore];
    if (us > them) w++;
    else if (us < them) l++;
    else t++;
  }
  const played = w + l + t;

  const group = (m: NMatch) => (m.level === "qual" ? "Qualifications" : m.finalsLevel ? "Finals" : "Playoffs");
  const order = { Qualifications: 0, Playoffs: 1, Finals: 2 };
  const rows = [...mine]
    .sort((a, b) => order[group(a)] - order[group(b)] || a.order - b.order)
    .map((m) => ({ ...matchRow(m, `${ev.basePath}/matches/${m.slug}`), group: group(m) }));

  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
      <div className="grid gap-5 lg:grid-cols-[17rem_1fr]">
        <div className="space-y-4">
          <div>
            <Link href={ev.basePath} className="text-lg font-bold leading-tight text-sky-300 hover:underline">
              {ev.name}
            </Link>{" "}
            {ev.live && <LiveBadge />}
            <p className="mt-1 text-sm text-neutral-400">
              {dateRange(ev.start, ev.end)}
              {ev.week && ` · ${ev.week}`}
            </p>
            <p className="my-1 text-sm text-neutral-300">
              <EventTypeBadge kind={ev.kind} full />
            </p>
            {ev.location && <p className="text-sm text-neutral-500"><Place>{ev.location}</Place></p>}
          </div>

          {teamsToPlay(ev).includes(team) && <TeamNextMatch program={ev.program} team={team} event={eventIdFromHref(ev.basePath)} />}

          {(won || finalist) && (
            <div className={`rounded-lg px-3 py-2 text-center text-sm font-bold uppercase tracking-wider ${won ? "bg-amber-400/15 text-amber-200" : "bg-white/5 text-neutral-200"}`}>
              {won ? "🏆 Event winner" : "🥈 Finalist"}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-white/5 px-3 py-2 text-center">
              <div className="text-xs uppercase tracking-wider text-neutral-400">Rank</div>
              <div className="text-2xl font-bold tabular-nums">{ranking?.rank ?? "–"}</div>
              {ranking && <div className="text-xs text-neutral-500">of {ev.rankings.length}</div>}
            </div>
            <div className="rounded-lg bg-white/5 px-3 py-2 text-center">
              <div className="text-xs uppercase tracking-wider text-neutral-400">Record</div>
              <div className="text-2xl font-bold tabular-nums">{played ? `${w}-${l}-${t}` : "–"}</div>
              {ranking?.record && <div className="text-xs text-neutral-500">quals {ranking.record}</div>}
            </div>
          </div>

          {sos !== null && (
            <div className="flex items-baseline justify-between gap-2 border-t border-white/10 pt-3 text-sm">
              <Link href="/about#sos" className="text-xs font-semibold uppercase tracking-wider text-neutral-400 hover:underline">
                Strength of Schedule
              </Link>
              <span className="text-right tabular-nums">
                <b title={precise(sos)}>{signed(sos)}</b>
                <span className="block whitespace-nowrap text-xs text-neutral-500">#{sosRank(sosOf, sos)} hardest of {sosOf.filter((v) => v !== null).length}</span>
              </span>
            </div>
          )}

          {alliance && (
            <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">{alliance.name}</span>
              <span className="flex flex-wrap justify-end gap-1">
                {[...alliance.teams, ...(alliance.backup ? [alliance.backup] : [])].map((n) => (
                  <Link
                    key={n}
                    href={`/${ev.program}/team/${teamNumberOf(n)}`}
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${n === team ? "bg-sky-500/40 text-white" : "bg-white/10 text-neutral-300 hover:bg-white/20"}`}
                  >
                    {n}
                  </Link>
                ))}
              </span>
            </div>
          )}

          {awards.length > 0 && (
            <div className="border-t border-white/10 pt-3">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">Awards</div>
              <ul className="space-y-0.5 text-sm">
                {awards.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          {status && <p className="border-t border-white/10 pt-3 text-xs text-neutral-500">{status}</p>}
        </div>

        <div className="min-w-0">
          <MatchTable program={ev.program} matches={rows} highlight={team} bonusLabels={ev.bonusLabels} />
        </div>
      </div>
    </section>
  );
}
