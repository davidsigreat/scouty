"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import { findElsewhere, gapOf, isFound, type FoundTeam, type RaceBoard, type RaceIndex, type RaceTeam } from "@/lib/race/build";
import { raceHref } from "@/lib/race/href";

const STEP = 100;
const SHOW = { all: "All teams", in: "Has a spot", line: "Above the line", out: "Below the line" } as const;
type Show = keyof typeof SHOW;

const cellClass = "border-b border-white/5 px-2 py-1.5";
const headClass = "border-b border-white/10 px-2 py-2 text-xs font-medium uppercase tracking-wider text-neutral-400";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

function Status({ t }: { t: Pick<RaceTeam, "status" | "how" | "played"> }) {
  if (t.status === "in") return <span className="text-emerald-300">In{t.how && <span className="text-neutral-400"> · {t.how}</span>}</span>;
  if (t.status === "declined") return <span className="text-neutral-500">Declined its spot</span>;
  if (t.status === "line") return <span className="text-sky-300">Above the line</span>;
  return <span className="text-neutral-500">{t.played ? "Below the line" : "Hasn't played"}</span>;
}

/** Every group's teams, asked for once per season and only when somebody searches. */
const indexes = new Map<number, Promise<RaceIndex>>();
function getIndex(season: number): Promise<RaceIndex> {
  const known = indexes.get(season);
  if (known) return known;
  const asked = fetch(`/api/race?season=${season}`).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<RaceIndex>;
  });
  indexes.set(season, asked);
  asked.catch(() => indexes.delete(season));
  return asked;
}

/**
 * A group's teams by points. They're all here already, and more rows are drawn as you scroll. Searching
 * also finds teams in the other groups.
 */
export function RaceTable({ board, season, initialFind }: { board: RaceBoard; season: number; initialFind: string }) {
  const [find, setFind] = useState(initialFind);
  const [show, setShow] = useState<Show>("all");
  const [count, setCount] = useState(STEP);
  const racing = board.line !== null;
  const q = find.trim().toLowerCase();
  const shown = (t: Pick<RaceTeam, "status">) => show === "all" || t.status === show;
  const matches = board.teams.filter((t) => shown(t) && isFound(t, find));
  const rows = matches.slice(0, count);

  const [index, setIndex] = useState<RaceIndex | null>(null);
  const [error, setError] = useState(false);
  const loadIndex = () => {
    setError(false);
    getIndex(season).then(setIndex, () => setError(true));
  };
  const searching = q !== "";
  useEffect(() => {
    if (!searching) return;
    let live = true;
    getIndex(season).then(
      (i) => live && setIndex(i),
      () => live && setError(true),
    );
    return () => {
      live = false;
    };
  }, [searching, season]);
  const others = index ? findElsewhere(index, board.key, find).filter(shown) : [];
  const otherRows = others.slice(0, Math.max(0, count - matches.length));

  const more = matches.length + others.length > count;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!more || !el) return;
    // Made again after each step, so it goes on while the end is still in view.
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && setCount(count + STEP), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, count]);

  const lastAbove = racing && show === "all" && !q ? board.teams.findLast((t) => t.status === "line")?.n : undefined;
  const upcoming = racing && board.teams.some((t) => t.left);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={find}
          onChange={(e) => {
            setFind(e.target.value);
            setCount(STEP);
          }}
          placeholder="Team number or name"
          aria-label="Find a team"
          className="w-full rounded-md border border-white/10 bg-neutral-900 px-2.5 py-1.5 text-sm focus:border-sky-400 focus:outline-none sm:w-56"
        />
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5 text-sm">
          {(Object.keys(SHOW) as Show[])
            .filter((s) => racing || s === "all" || s === "in")
            .map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={show === s}
                onClick={() => {
                  setShow(s);
                  setCount(STEP);
                }}
                className={`tap rounded-md px-2.5 py-1 ${show === s ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}
              >
                {SHOW[s]}
              </button>
            ))}
        </div>
      </div>
      {rows.length ? (
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full border-separate border-spacing-0 sm:min-w-max text-sm">
            <thead>
              <tr>
                <th className={`${headClass} text-right`}>#</th>
                <th className={`${headClass} pin-left text-left`}>Team</th>
                <th className={`${headClass} text-right`}>Points</th>
                {racing && (
                  <th className={`${headClass} text-right`} title="Points above or below the last team that would get a spot right now">
                    To line
                  </th>
                )}
                {upcoming && (
                  <th className={`${headClass} text-right`} title="Events still to come that can add points">
                    Events left
                  </th>
                )}
                <th className={`${headClass} text-left max-sm:hidden`}>Worlds</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const gap = gapOf(board, t);
                return (
                  <Fragment key={t.n}>
                    <tr>
                      <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{t.rank}</td>
                      <td className={`${cellClass} pin-left`}>
                        <div className="max-sm:whitespace-normal">
                          <Link href={`/frc/team/${t.n}`} className="text-sky-300 hover:underline">
                            {t.n}
                          </Link>{" "}
                          {t.name}
                          {t.from && <span className="hidden text-xs text-neutral-500 sm:inline"> · {t.from}</span>}
                          <div className="text-xs sm:hidden">
                            <Status t={t} />
                          </div>
                        </div>
                      </td>
                      <td className={`${cellClass} text-right tabular-nums`} title={t.projected ? `${t.points - t.projected} earned, ${t.projected} projected for a second event` : undefined}>
                        {t.projected > 0 && <span className="text-neutral-500">~</span>}
                        {t.points}
                      </td>
                      {racing && <td className={`${cellClass} text-right tabular-nums ${gap === null ? "text-neutral-500" : t.status === "line" ? "text-sky-300" : "text-neutral-400"}`}>{gap === null ? "–" : signed(gap)}</td>}
                      {upcoming && <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{t.left ?? "–"}</td>}
                      <td className={`${cellClass} max-sm:hidden`}>
                        <Status t={t} />
                      </td>
                    </tr>
                    {t.n === lastAbove && (
                      <tr>
                        <td colSpan={6} className="border-b border-amber-400/40 bg-amber-400/10 px-2 py-1 text-xs font-medium text-amber-200">
                          The line right now: {board.line} points
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-neutral-500">{q ? `No teams match “${find.trim()}” in ${board.title}${index && !others.length ? " or the other groups" : ""}.` : "No teams match."}</p>
      )}
      {q && (
        <div className="mt-4 text-sm">
          {error ? (
            <p className="text-neutral-400">
              Couldn&apos;t search the other groups.{" "}
              <button type="button" onClick={loadIndex} className="text-sky-300 hover:underline">
                Try again
              </button>
            </p>
          ) : !index ? (
            <p className="text-neutral-500">Searching the other groups…</p>
          ) : (
            otherRows.length > 0 && <Elsewhere rows={otherRows} groups={index.groups} season={season} />
          )}
        </div>
      )}
      {more && <div ref={sentinel} className="h-8" aria-hidden />}
      {board.teams.some((t) => t.projected) && (
        <p className="mt-3 text-xs text-neutral-400">~ includes FIRST&apos;s projection for teams that have played one regional: 0.6 × their points + 14.</p>
      )}
    </div>
  );
}

/** Search results from the other groups. Each group's name opens it at that team. */
function Elsewhere({ rows, groups, season }: { rows: FoundTeam[]; groups: Record<string, string>; season: number }) {
  return (
    <>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">In other groups</h3>
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full border-separate border-spacing-0 sm:min-w-max text-sm">
          <thead>
            <tr>
              <th className={`${headClass} text-right`}>#</th>
              <th className={`${headClass} pin-left text-left`}>Team</th>
              <th className={`${headClass} text-left max-sm:hidden`}>Group</th>
              <th className={`${headClass} text-right`}>Points</th>
              <th className={`${headClass} text-left max-sm:hidden`}>Worlds</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={`${t.group}:${t.n}`}>
                <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{t.rank}</td>
                <td className={`${cellClass} pin-left`}>
                  <div className="max-sm:whitespace-normal">
                    <Link href={`/frc/team/${t.n}`} className="text-sky-300 hover:underline">
                      {t.n}
                    </Link>{" "}
                    {t.name}
                    <div className="text-xs sm:hidden">
                      <Link href={raceHref(season, t.group, t.n)} scroll={false} className="text-sky-300 hover:underline">
                        {groups[t.group]}
                      </Link>
                      <div>
                        <Status t={t} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className={`${cellClass} max-sm:hidden`}>
                  <Link href={raceHref(season, t.group, t.n)} scroll={false} className="text-sky-300 hover:underline">
                    {groups[t.group]}
                  </Link>
                </td>
                <td className={`${cellClass} text-right tabular-nums`}>{t.points}</td>
                <td className={`${cellClass} max-sm:hidden`}>
                  <Status t={t} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
