"use client";

import { useEffect, useMemo, useState } from "react";
import { isFound, type RaceIndex } from "@/lib/race/build";
import { getIndex, GroupedTeams, More, RaceBar, STEP, type Show } from "./parts";

/**
 * Every FRC team in the race, whatever its group. The page comes with the first rows (`first`), and the
 * rest are asked for once a search, a filter or scrolling needs them.
 */
export function AllTeams({ first, total, season, initialFind }: { first: RaceIndex; total: number; season: number; initialFind: string }) {
  const [find, setFind] = useState(initialFind);
  const [show, setShow] = useState<Show>("all");
  const [count, setCount] = useState(STEP);
  const [full, setFull] = useState<RaceIndex | null>(null);
  const [error, setError] = useState(false);

  const q = find.trim();
  const needed = !full && !error && (q !== "" || show !== "all" || count > first.teams.length) && total > first.teams.length;
  useEffect(() => {
    if (!needed) return;
    let live = true;
    getIndex(season).then(
      (i) => live && setFull(i),
      () => live && setError(true),
    );
    return () => {
      live = false;
    };
  }, [needed, season]);

  const index = full ?? first;
  const places = useMemo(() => new Map(index.teams.map((t, i) => [t.n, i + 1])), [index]);
  const matches = index.teams.filter((t) => (show === "all" || t.status === show) && isFound(t, find)).sort((a, b) => Number(String(b.n) === q) - Number(String(a.n) === q));
  const rows = matches.slice(0, count);
  const more = matches.length > count || (!full && !needed && !error && total > first.teams.length);

  return (
    <div>
      <RaceBar
        find={find}
        onFind={(v) => {
          setFind(v);
          setCount(STEP);
        }}
        show={show}
        onShow={(v) => {
          setShow(v);
          setCount(STEP);
        }}
        racing={Object.values(first.lines).some((l) => l !== null)}
      />
      {rows.length > 0 && <GroupedTeams rows={rows} groups={index.groups} lines={index.lines} season={season} places={places} />}
      {error ? (
        <p className="mt-3 text-sm text-neutral-400">
          Couldn&apos;t load the rest of the teams.{" "}
          <button type="button" onClick={() => setError(false)} className="text-sky-300 hover:underline">
            Try again
          </button>
        </p>
      ) : needed ? (
        <p className="mt-3 text-sm text-neutral-500">Loading teams…</p>
      ) : (
        !rows.length && <p className="text-sm text-neutral-500">{q ? `No teams match “${q}”.` : "No teams match."}</p>
      )}
      {more && <More count={count} onMore={() => setCount(count + STEP)} />}
      {rows.some((t) => t.projected) && <p className="mt-3 text-xs text-neutral-400">~ includes FIRST&apos;s projection for teams that have played one regional: 0.6 × their points + 14.</p>}
    </div>
  );
}
