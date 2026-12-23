"use client";

import Link from "@/components/Link";
import { useEffect, useState } from "react";
import { LocalTime } from "@/components/LocalTime";
import type { Program } from "@/lib/event/types";
import { useStarred } from "@/lib/my-teams";
import { teamNumberOf, type TeamId } from "@/lib/team-id";
import type { NextMatch } from "@/lib/teams/summary-types";

const TONE = { red: "text-red-300", blue: "text-sky-300" };

function Teams({ program, list, tone }: { program: Program; list: TeamId[]; tone: string }) {
  return list.map((t, i) => (
    <span key={t}>
      {i > 0 && ", "}
      <Link href={`/${program}/team/${teamNumberOf(t)}`} className={`${tone} tabular-nums hover:underline`}>
        {t}
      </Link>
    </span>
  ));
}

/** When a team plays next, who with and against, and its chance to win. */
export function NextMatchText({ program, next }: { program: Program; next: NextMatch }) {
  const pct = next.chance === null ? null : Math.round(next.chance * 100);
  return (
    <>
      <span className="block">
        <Link href={next.href} className="font-semibold text-sky-300 hover:underline">
          {next.label}
        </Link>
        {next.time && (
          <>
            {next.estimated ? ", about " : ", scheduled "}
            <LocalTime iso={next.time} className="font-semibold text-neutral-100" />
          </>
        )}
        {next.ahead !== null && <span className="text-neutral-400"> · {next.ahead === 0 ? "up next" : `${next.ahead} ${next.ahead === 1 ? "match" : "matches"} before it`}</span>}
      </span>
      <span className="block text-neutral-400">
        {next.partners.length > 0 && (
          <>
            with <Teams program={program} list={next.partners} tone={TONE[next.color]} />{" "}
          </>
        )}
        {next.opponents.length > 0 && (
          <>
            against <Teams program={program} list={next.opponents} tone={TONE[next.color === "red" ? "blue" : "red"]} />
          </>
        )}
        {pct !== null && (
          <>
            {" · "}
            <b className="tabular-nums text-neutral-100">{pct}%</b> to win
          </>
        )}
      </span>
    </>
  );
}

/** A team's next match at one event, checked every minute. Shows nothing until there is one. */
export function TeamNextMatch({ program, team, event, named = false }: { program: Program; team: number; /** "2026hiho" */ event: string; /** Say which team it is. */ named?: boolean }) {
  const [next, setNext] = useState<NextMatch | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(`/api/teams/${program}/next?team=${team}&event=${event}`, { signal: stop.signal, cache: "no-store" });
        if (res.ok) setNext((await res.json()) as NextMatch | null);
      } catch {} // keep what's shown
    };
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 60_000);
    return () => {
      stop.abort();
      clearInterval(id);
    };
  }, [program, team, event]);

  if (!next) return null;
  return (
    <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-neutral-300">
      <div className="text-xs font-semibold uppercase tracking-wider text-sky-200">{named ? `${team}'s next match` : "Next match"}</div>
      <NextMatchText program={program} next={next} />
    </div>
  );
}

/** On an event's pages: the next match of each starred team that still has one. */
export function MyNextMatches({ program, event, teams }: { program: Program; event: string; /** Teams with a match to play. */ teams: TeamId[] }) {
  const mine = useStarred()?.filter((s) => s.program === program && teams.includes(s.number)) ?? [];
  if (!mine.length) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {mine.map((s) => (
        <TeamNextMatch key={s.number} program={program} team={s.number} event={event} named />
      ))}
    </div>
  );
}
