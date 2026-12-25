"use client";

import Link from "@/components/Link";
import { useEffect, useState } from "react";
import { TeamAvatar } from "@/components/TeamAvatar";
import { dateRange, fmt, precise } from "@/lib/format";
import { toggleStar, useStarred, type Starred } from "@/lib/my-teams";
import { wltText } from "@/lib/teams/record";
import type { TeamCard } from "@/lib/teams/summary-types";
import { NextMatchText } from "./NextMatch";
import { Star } from "./StarButton";

/** The visitor's starred teams, FRC and FTC together. */
export function MyTeams() {
  const starred = useStarred();
  if (!starred?.length) {
    return (
      // Until the stars are known, my-teams-tip turns into empty room for them if there are any.
      <p className={`${starred ? "" : "my-teams-tip "}text-center text-sm text-neutral-500`}>
        <span>Tip: open a team&apos;s page and press its star to keep it here, with its record, last match and next event.</span>
      </p>
    );
  }
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-400">My Teams</h2>
      <div className="grid gap-4 *:min-w-0 md:grid-cols-2">
        {starred.map((t) => (
          <TeamBox key={`${t.program}-${t.number}`} {...t} />
        ))}
      </div>
    </section>
  );
}

const RESULT = { W: "text-emerald-300", L: "text-neutral-400", T: "text-neutral-300" };
const WORD = { W: "Won", L: "Lost", T: "Tied" };
const link = "text-sky-300 hover:underline";

function TeamBox({ program, number }: Starred) {
  const [card, setCard] = useState<TeamCard | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const stop = new AbortController();
    const load = async () => {
      try {
        const res = await fetch(`/api/teams/${program}/card?team=${number}`, { signal: stop.signal, cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        setCard((await res.json()) as TeamCard);
        setFailed(false);
      } catch {
        // Keep showing what's already here if a refresh fails.
        if (!stop.signal.aborted) setFailed(true);
      }
    };
    load();
    // Keep up with events happening now.
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 120_000);
    return () => {
      stop.abort();
      clearInterval(id);
    };
  }, [program, number, tries]);

  const href = `/${program}/team/${number}`;
  return (
    <article className="min-h-(--my-card) rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <header className="flex items-start gap-3">
        <TeamAvatar program={program} number={number} size={40} />
        <div className="min-w-0 flex-1">
          <div className={`text-xs font-semibold ${program === "frc" ? "text-sky-400" : "text-orange-400"}`}>
            {program.toUpperCase()} {number}
          </div>
          <Link href={href} className="block truncate font-bold text-neutral-100 hover:text-sky-300">
            {card?.name ?? `Team ${number}`}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => toggleStar({ program, number })}
          aria-label={`Remove ${program.toUpperCase()} ${number} from My Teams`}
          title="Remove from My Teams"
          className="rounded p-1 text-amber-300 hover:bg-white/10"
        >
          <Star filled />
        </button>
      </header>

      {!card ? (
        failed ? (
          <p className="mt-3 text-sm text-neutral-400">
            Couldn&apos;t load this team.{" "}
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setTries((n) => n + 1);
              }}
              className={link}
            >
              Try again
            </button>
          </p>
        ) : (
          <div className="mt-3 animate-pulse space-y-2" aria-label="Loading">
            <div className="h-5 w-1/2 rounded bg-white/10" />
            <div className="h-4 rounded bg-white/5" />
            <div className="h-4 rounded bg-white/5" />
          </div>
        )
      ) : (
        <>
          <p className="mt-3 text-sm text-neutral-300">
            <span className="text-neutral-500">{card.seasonLabel}</span>{" "}
            {card.record || card.stat ? (
              <>
                {card.record && <b className="tabular-nums text-neutral-100">{wltText(card.record)}</b>}
                {card.record && card.stat && " · "}
                {card.stat && (
                  <>
                    {card.stat.label} <b title={precise(card.stat.value)} className="tabular-nums text-neutral-100">{fmt(card.stat.value)}</b>
                    {card.stat.rank && <span className="text-neutral-500"> #{card.stat.rank}</span>}
                  </>
                )}
              </>
            ) : (
              "No matches yet"
            )}
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {card.live && (
              <>
                <dt className="font-semibold text-red-400">Live now</dt>
                <dd className="min-w-0 truncate">
                  <Link href={card.live.href} className={link}>
                    {card.live.name}
                  </Link>
                </dd>
              </>
            )}
            {card.nextMatch && (
              <>
                <dt className="font-semibold text-sky-200">Next match</dt>
                <dd className="min-w-0 text-neutral-300">
                  <NextMatchText program={program} next={card.nextMatch} />
                </dd>
              </>
            )}
            {card.last && (
              <>
                <dt className="text-neutral-500">Last match</dt>
                <dd className="min-w-0">
                  <Link href={card.last.match.href} className="tabular-nums hover:underline">
                    <span className={`font-semibold ${RESULT[card.last.match.result]}`}>{WORD[card.last.match.result]}</span> {card.last.match.us}–{card.last.match.them}{" "}
                    <span className="text-neutral-400">in {card.last.match.label}</span>
                  </Link>
                  <Link href={card.last.eventHref} className="block truncate text-xs text-neutral-500 hover:underline">
                    {card.last.event}
                    {card.last.finish && ` · ${card.last.finish === "winner" ? "Event winner" : "Finalist"}`}
                  </Link>
                </dd>
              </>
            )}
            <dt className="text-neutral-500">Next event</dt>
            <dd className="min-w-0">
              {card.next ? (
                <>
                  <Link href={card.next.href} className={`block truncate ${link}`}>
                    {card.next.name}
                  </Link>
                  <span className="text-xs text-neutral-500">{dateRange(card.next.start, card.next.end)}</span>
                </>
              ) : (
                <span className="text-neutral-500">None scheduled yet</span>
              )}
            </dd>
          </dl>
        </>
      )}
    </article>
  );
}
