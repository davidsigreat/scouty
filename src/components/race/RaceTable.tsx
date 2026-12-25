"use client";

import { Fragment, useState } from "react";
import Link from "@/components/Link";
import { gapOf, type RaceBoard, type RaceTeam } from "@/lib/race/build";

const STEP = 100;
const SHOW = { all: "All teams", in: "Has a spot", line: "Above the line", out: "Below the line" } as const;
type Show = keyof typeof SHOW;

const cellClass = "border-b border-white/5 px-2 py-1.5";
const headClass = "border-b border-white/10 px-2 py-2 text-xs font-medium uppercase tracking-wider text-neutral-400";

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

function Status({ t }: { t: RaceTeam }) {
  if (t.status === "in") return <span className="text-emerald-300">In{t.how && <span className="text-neutral-400"> · {t.how}</span>}</span>;
  if (t.status === "declined") return <span className="text-neutral-500">Declined its spot</span>;
  if (t.status === "line") return <span className="text-sky-300">Above the line</span>;
  return <span className="text-neutral-500">{t.played ? "Below the line" : "Hasn't played"}</span>;
}

/** A group's teams by points. Every team is already here, so finding and filtering ask nothing of the server. */
export function RaceTable({ board, initialFind }: { board: RaceBoard; initialFind: string }) {
  const [find, setFind] = useState(initialFind);
  const [show, setShow] = useState<Show>("all");
  const [count, setCount] = useState(STEP);
  const racing = board.line !== null;
  const q = find.trim().toLowerCase();
  const matches = board.teams.filter((t) => (show === "all" || t.status === show) && (!q || String(t.n).startsWith(q) || t.name.toLowerCase().includes(q)));
  const rows = matches.slice(0, count);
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
          <table className="w-full min-w-max border-collapse text-sm">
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
                <th className={`${headClass} text-left`}>Worlds</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const gap = gapOf(board, t);
                return (
                  <Fragment key={t.n}>
                    <tr>
                      <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{t.rank}</td>
                      <td className={`${cellClass} pin-left max-w-44 truncate sm:max-w-none`}>
                        <Link href={`/frc/team/${t.n}`} className="text-sky-300 hover:underline">
                          {t.n}
                        </Link>{" "}
                        {t.name}
                        {t.from && <span className="hidden text-xs text-neutral-500 sm:inline"> · {t.from}</span>}
                      </td>
                      <td className={`${cellClass} text-right tabular-nums`} title={t.projected ? `${t.points - t.projected} earned, ${t.projected} projected for a second event` : undefined}>
                        {t.projected > 0 && <span className="text-neutral-500">~</span>}
                        {t.points}
                      </td>
                      {racing && <td className={`${cellClass} text-right tabular-nums ${gap === null ? "text-neutral-500" : t.status === "line" ? "text-sky-300" : "text-neutral-400"}`}>{gap === null ? "–" : signed(gap)}</td>}
                      {upcoming && <td className={`${cellClass} text-right tabular-nums text-neutral-400`}>{t.left ?? "–"}</td>}
                      <td className={cellClass}>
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
        <p className="text-sm text-neutral-500">No teams match{q ? ` “${find.trim()}” here. They may be in another group.` : "."}</p>
      )}
      {matches.length > rows.length && (
        <button type="button" onClick={() => setCount(count + STEP)} className="tap mt-3 rounded-md bg-white/5 px-3 py-1.5 text-sm text-neutral-200 hover:bg-white/10">
          Show more ({matches.length - rows.length} left)
        </button>
      )}
      {board.teams.some((t) => t.projected) && (
        <p className="mt-3 text-xs text-neutral-400">~ includes FIRST&apos;s projection for teams that have played one regional: 0.6 × their points + 14.</p>
      )}
    </div>
  );
}
