"use client";

import { useEffect, useRef } from "react";
import Link from "@/components/Link";
import { gapOf, type FoundTeam, type RaceIndex, type RaceTeam } from "@/lib/race/build";
import { raceHref } from "@/lib/race/href";

export const STEP = 100;
export const SHOW = { all: "All teams", in: "Has a spot", line: "Above the line", out: "Below the line" } as const;
export type Show = keyof typeof SHOW;

export const cellClass = "border-b border-white/5 px-2 py-1.5";
export const headClass = "border-b border-white/10 px-2 py-2 text-xs font-medium uppercase tracking-wider text-neutral-400";

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export function Status({ t }: { t: Pick<RaceTeam, "status" | "how" | "played"> }) {
  if (t.status === "in") return <span className="text-emerald-300">In{t.how && <span className="text-neutral-400"> · {t.how}</span>}</span>;
  if (t.status === "declined") return <span className="text-neutral-500">Declined its spot</span>;
  if (t.status === "line") return <span className="text-sky-300">Above the line</span>;
  return <span className="text-neutral-500">{t.played ? "Below the line" : "Hasn't played"}</span>;
}

/** Every group's teams, asked for once per season and only when a search, a filter or scrolling needs them. */
const indexes = new Map<number, Promise<RaceIndex>>();
export function getIndex(season: number): Promise<RaceIndex> {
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

/** Goes at the end of a list, and asks for more rows when it's nearly in view. `count` is how many there are now. */
export function More({ count, onMore }: { count: number; onMore: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  const ask = useRef(onMore);
  useEffect(() => {
    ask.current = onMore;
  });
  useEffect(() => {
    if (!end.current) return;
    // Made again after each step, so it goes on while the end is still in view.
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && ask.current(), { rootMargin: "600px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [count]);
  return <div ref={end} className="h-8" aria-hidden />;
}

/** The search box and the Show buttons. */
export function RaceBar({ find, onFind, show, onShow, racing }: { find: string; onFind: (v: string) => void; show: Show; onShow: (v: Show) => void; racing: boolean }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <input
        type="search"
        value={find}
        onChange={(e) => onFind(e.target.value)}
        placeholder="Team number or name"
        aria-label="Find a team"
        className="w-full rounded-md border border-white/10 bg-neutral-900 px-2.5 py-1.5 text-sm focus:border-sky-400 focus:outline-none sm:w-56"
      />
      <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5 text-sm max-sm:grid max-sm:w-full max-sm:grid-cols-2">
        {(Object.keys(SHOW) as Show[])
          .filter((s) => racing || s === "all" || s === "in")
          .map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={show === s}
              onClick={() => onShow(s)}
              className={`tap fill-phone rounded-md px-2.5 py-1 ${show === s ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}
            >
              {SHOW[s]}
            </button>
          ))}
      </div>
    </div>
  );
}

/** Teams from more than one group. Each group's name opens it at that team. `places` numbers them by their place in the list of every team, rather than in their group. */
export function GroupedTeams({ rows, groups, lines, season, places }: { rows: FoundTeam[]; groups: RaceIndex["groups"]; lines: RaceIndex["lines"]; season: number; places?: Map<number, number> }) {
  const racing = Object.values(lines).some((l) => l !== null);
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full border-separate border-spacing-0 text-sm sm:min-w-max">
        <thead>
          <tr>
            <th className={`${headClass} text-right`}>#</th>
            <th className={`${headClass} pin-left text-left`}>Team</th>
            <th className={`${headClass} text-left max-sm:hidden`}>Group</th>
            <th className={`${headClass} text-right`}>Points</th>
            {racing && (
              <th className={`${headClass} text-right`} title="Points above or below the last team that would get a spot in its group right now">
                To line
              </th>
            )}
            <th className={`${headClass} text-left max-sm:hidden`}>Worlds</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const gap = gapOf({ line: lines[t.group] }, t);
            const group = (
              <>
                <Link href={raceHref(season, t.group, t.n)} scroll={false} className="text-sky-300 hover:underline">
                  {groups[t.group]}
                </Link>
                {places && <span className="text-neutral-400"> · #{t.rank}</span>}
              </>
            );
            return (
              <tr key={`${t.group}:${t.n}`}>
                <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{places?.get(t.n) ?? t.rank}</td>
                <td className={`${cellClass} pin-left`}>
                  <div className="max-sm:whitespace-normal">
                    <Link href={`/frc/team/${t.n}`} className="text-sky-300 hover:underline">
                      {t.n}
                    </Link>{" "}
                    {t.name}
                    <div className="text-xs sm:hidden">
                      {group}
                      <div>
                        <Status t={t} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className={`${cellClass} max-sm:hidden`}>{group}</td>
                <td className={`${cellClass} text-right tabular-nums`}>
                  {t.projected > 0 && <span className="text-neutral-500">~</span>}
                  {t.points}
                </td>
                {racing && <td className={`${cellClass} text-right tabular-nums ${t.status === "line" ? "text-sky-300" : "text-neutral-400"}`}>{gap === null ? "–" : signed(gap)}</td>}
                <td className={`${cellClass} max-sm:hidden`}>
                  <Status t={t} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
