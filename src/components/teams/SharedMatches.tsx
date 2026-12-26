"use client";

import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { MatchTable } from "@/components/MatchTable";
import { tally, together, type SharedHistory } from "@/lib/teams/shared-types";

type Program = "frc" | "ftc";
type Show = "all" | "against" | "with";

/** Rows shown at first. Teams from the same area can share over a hundred matches. */
const FIRST_ROWS = 20;

/** Every match two of the compared teams have been in together. */
export function SharedMatches({ program, teams }: { program: Program; teams: number[] }) {
  const [picked, setPicked] = useState<[number | null, number | null]>([null, null]);
  const [tries, setTries] = useState(0);
  if (!teams.length) return null;
  // A pick is dropped when its team is removed from the comparison.
  const a = teams.find((t) => t === picked[0]) ?? teams.find((t) => t !== picked[1])!;
  const b = teams.find((t) => t === picked[1] && t !== a) ?? teams.find((t) => t !== a);
  const pick = (value: number, other: number, label: string, set: (n: number) => void) => (
    <select aria-label={label} value={value} onChange={(e) => set(Number(e.target.value))} className="rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none">
      {teams.map((t) => (
        <option key={t} value={t} disabled={t === other}>
          {t}
        </option>
      ))}
    </select>
  );
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">Head to head{b && teams.length === 2 && ` · ${a} and ${b}`}</h2>
        {b && teams.length > 2 && (
          <div className="flex items-center gap-2 text-sm text-neutral-400">
            {pick(a, b, "First team", (n) => setPicked([n, b]))} and {pick(b, a, "Second team", (n) => setPicked([a, n]))}
          </div>
        )}
      </div>
      {b ? (
        <Pair key={`${a}-${b}-${tries}`} program={program} a={a} b={b} retry={() => setTries(tries + 1)} />
      ) : (
        <p className="text-sm text-neutral-400">Add another team above to see every match the two have played with or against each other.</p>
      )}
    </section>
  );
}

function Pair({ program, a, b, retry }: { program: Program; a: number; b: number; retry: () => void }) {
  const [data, setData] = useState<SharedHistory | "loading" | "none" | "error">("loading");
  const [show, setShow] = useState<Show>("all");
  const [full, setFull] = useState(false);

  useEffect(() => {
    let on = true;
    fetch(`/api/teams/${program}/shared?teams=${Math.min(a, b)},${Math.max(a, b)}`)
      .then(async (r) => (r.ok ? ((await r.json()) as SharedHistory) : r.status === 404 ? ("none" as const) : ("error" as const)))
      .catch(() => "error" as const)
      .then((d) => on && setData(d));
    return () => {
      on = false;
    };
  }, [program, a, b]);

  if (data === "loading") return <p className="min-h-40 text-sm text-neutral-400">Loading every season…</p>;
  if (data === "none") return <p className="text-sm text-neutral-400">One of these teams wasn&apos;t found.</p>;
  if (data === "error")
    return (
      <p className="text-sm text-neutral-400">
        Couldn&apos;t load their matches.{" "}
        <button type="button" onClick={retry} className="tap cursor-pointer text-sky-300 hover:underline">
          Try again
        </button>
      </p>
    );

  const name = (n: number) => (
    <>
      <Link href={`/${program}/team/${n}`} className="font-medium text-neutral-100 hover:underline">
        {n}
      </Link>{" "}
      {data.names[n]}
    </>
  );
  const rows = data.events.flatMap((e) =>
    e.matches.map((m) => {
      const same = together(m, a, b);
      return { ...m, same, group: `${e.seasonLabel} · ${e.name}`, ...(same && { note: "Together" }) };
    }),
  );
  if (!rows.length)
    return (
      <p className="text-sm text-neutral-400">
        {name(a)} and {name(b)} haven&apos;t been in a match together{program === "ftc" && " since 2019, the first season we have matches for"}.
      </p>
    );

  const t = tally(rows, a, b);
  const partners = rows.filter((r) => r.same).length;
  const listed = show === "all" ? rows : rows.filter((r) => r.same === (show === "with"));
  const tabs: [Show, string, number][] = [
    ["all", "All", rows.length],
    ["against", "Against", rows.length - partners],
    ["with", "Together", partners],
  ];
  const tile = "min-w-0 rounded-lg bg-white/5 px-3 py-2";
  const big = "text-2xl font-bold tabular-nums";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {([[a, t.a], [b, t.b]] as const).map(([n, wins]) => (
          <div key={n} className={tile}>
            <div className="truncate text-xs text-neutral-400">{name(n)}</div>
            <div className={big}>
              {wins} <span className="text-sm font-normal text-neutral-400">{wins === 1 ? "win" : "wins"}</span>
            </div>
          </div>
        ))}
        <div className={`${tile} max-sm:col-span-2`}>
          <div className="text-xs text-neutral-400">On the same alliance (W-L-T)</div>
          <div className={big}>{t.with.wins + t.with.losses + t.with.ties ? `${t.with.wins}-${t.with.losses}-${t.with.ties}` : "–"}</div>
        </div>
      </div>
      {t.ties > 0 && (
        <p className="text-sm text-neutral-400">
          They also tied {t.ties === 1 ? "once" : `${t.ties} times`} against each other.
        </p>
      )}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Matches to show">
        {tabs.map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            aria-pressed={show === key}
            disabled={!count}
            onClick={() => setShow(key)}
            className={`tap fill-phone cursor-pointer rounded-md px-2.5 py-1 text-sm disabled:cursor-default disabled:opacity-50 ${show === key ? "bg-sky-500/20 text-sky-200" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}
          >
            {label} ({count})
          </button>
        ))}
      </div>
      <MatchTable program={program} matches={full ? listed : listed.slice(0, FIRST_ROWS)} highlight={a} also={b} />
      {!full && listed.length > FIRST_ROWS && (
        <button type="button" onClick={() => setFull(true)} className="tap cursor-pointer text-sm text-sky-300 hover:underline">
          Show all {listed.length} matches
        </button>
      )}
      <p className="text-xs text-neutral-500">
        Every season, newest first, with playoffs{program === "frc" ? " and offseason events" : ", scrimmages and offseason events"}. Matches from{" "}
        {program === "frc" ? "The Blue Alliance" : "FIRST, from the 2019-20 season on"}.
      </p>
    </div>
  );
}
