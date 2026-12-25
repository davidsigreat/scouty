"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { TeamAvatar } from "@/components/TeamAvatar";
import { WorldsStar, WorldsStarKey } from "@/components/worlds/WorldsStar";
import type { Program } from "@/lib/event/types";
import { sortTeams, type TeamCol, type TeamRow } from "@/lib/event/team-table";
import { fmt, precise, signed } from "@/lib/format";
import { cutoffsOf, tierOf } from "@/lib/percentile";
import { teamNumberOf } from "@/lib/team-id";
import Link from "@/components/Link";
import { Place } from "@/components/Place";

type Props = { program: Program; /** Star teams with a Worlds spot that season. */ starSeason?: string; cols: TeamCol[]; rows: TeamRow[]; /** Column sorted by at first. */ initial: string };

/** An event's teams. Press a column's name to sort by it, and again to reverse. The choice is kept in the address. */
export function EventTeamTable(props: Props) {
  // A saved page can't know the address's choice, so it holds the table in its first order.
  return (
    <Suspense fallback={<TeamTable {...props} q={FIRST_ORDER} />}>
      <SortedTable {...props} />
    </Suspense>
  );
}

const FIRST_ORDER = new URLSearchParams();

function SortedTable(props: Props) {
  return <TeamTable {...props} q={useSearchParams()} />;
}

function TeamTable({ program, starSeason, cols, rows, initial, q }: Props & { q: URLSearchParams }) {
  const col = cols.find((c) => c.key === q.get("sort")) ?? cols.find((c) => c.key === initial) ?? cols[0];
  const dir = q.get("dir");
  const asc = dir === "asc" || (dir !== "desc" && !!col.asc);
  const sorted = sortTeams(rows, col, asc);
  const cutoffs = Object.fromEntries(cols.filter((c) => c.tint).map((c) => [c.key, cutoffsOf(rows.map((r) => r.v[c.key] as number | null))]));

  const sortBy = (c: TeamCol) => {
    const next = c.key === col.key ? !asc : !!c.asc;
    const sp = new URLSearchParams(q);
    sp.set("sort", c.key);
    sp.set("dir", next ? "asc" : "desc");
    // Every team is already here, so there's nothing to ask the server for.
    window.history.replaceState(null, "", `?${sp}`);
  };

  const cell = (c: TeamCol, r: TeamRow) => {
    const v = r.v[c.key] ?? null;
    if (v === null) return <span className="text-neutral-500">–</span>;
    if (typeof v === "string") return c.key === "location" ? <Place>{v}</Place> : v;
    if (c.kind === "seed") return `#${v}`;
    if (c.max) {
      return (
        <span className="relative block min-w-14 overflow-hidden rounded bg-white/[0.04] px-1.5">
          <span aria-hidden className="absolute inset-y-0 left-0 bg-sky-400/25" style={{ width: `${Math.min(100, Math.max(0, (v / c.max) * 100))}%` }} />
          <span className={`relative ${v ? "" : "text-neutral-500"}`}>{fmt(v, c.digits)}</span>
        </span>
      );
    }
    const text = c.signed ? signed(v, c.digits) : fmt(v, c.digits);
    return c.tint ? <Tinted tier={tierOf(v, cutoffs[c.key])} v={v} digits={c.digits}>{text}</Tinted> : <span title={precise(v, c.digits)}>{text}</span>;
  };

  return (
    <>
      {Object.values(cutoffs).some(Boolean) && (
        <div className="mb-3">
          <PercentileKey note="among teams at this event" />
        </div>
      )}
      {starSeason && <WorldsStarKey program={program} season={starSeason} teams={rows.map((r) => r.team)} className="mb-3" />}
      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {cols.map((c) => {
                const on = c.key === col.key;
                const left = c.kind === "team" || c.kind === "text";
                return (
                  <th
                    key={c.key}
                    aria-sort={on ? (asc ? "ascending" : "descending") : undefined}
                    className={`border-b border-white/10 p-0 text-xs font-medium uppercase tracking-wider ${left ? "text-left" : "text-right"} ${c.kind === "team" ? "pin-left" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => sortBy(c)}
                      title={c.title}
                      className={`w-full whitespace-nowrap px-2 py-2 uppercase tracking-wider hover:text-neutral-100 ${left ? "text-left" : "text-right"} ${on ? "text-sky-300" : "text-neutral-400"}`}
                    >
                      {c.label}
                      {on && <span aria-hidden>{asc ? " ▲" : " ▼"}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.team} className={r.on ? "bg-emerald-400/10 hover:bg-emerald-400/15" : "hover:bg-white/[0.03]"}>
                {cols.map((c) =>
                  c.kind === "team" ? (
                    <td key={c.key} className="pin-left border-b border-white/5 px-2 py-1.5" style={r.on ? { background: "#152727" } : undefined}>
                      <div className="pin-name">
                        <TeamAvatar program={program} number={r.team} className="mr-1.5" />
                        {starSeason && <WorldsStar program={program} season={starSeason} team={r.team} />}
                        <Link href={`/${program}/team/${teamNumberOf(r.team)}`} className="text-sky-300 hover:underline">
                          {r.team}
                        </Link>{" "}
                        <span className="text-neutral-400">{r.name}</span>
                      </div>
                    </td>
                  ) : (
                    <td
                      key={c.key}
                      className={`border-b border-white/5 px-2 py-1.5 ${c.kind === "text" ? (r.on ? "text-emerald-300" : "text-neutral-400") : "text-right tabular-nums"} ${c.key === "rank" || c.key === col.key ? "font-semibold" : ""}`}
                    >
                      {cell(c, r)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
