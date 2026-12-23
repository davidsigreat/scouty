"use client";

import Link from "@/components/Link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { PercentileKey, Tinted } from "@/components/Percentile";
import { fmt, precise } from "@/lib/format";
import { cutoffsOf, tierOf } from "@/lib/percentile";
import { rankPicks, weakestPart, type PartKey, type PickSort, type PickTeam } from "@/lib/prep/picks";
import type { PrepKey } from "@/lib/prep/predict";
import { compareTeams, teamNumberOf } from "@/lib/team-id";

type Program = "frc" | "ftc";
/** `us` starts with your own team. `taken` are teams on other alliances. Team ids are kept as text. */
type Board = { us: string[]; taken: string[] };

const EMPTY: Board = { us: [], taken: [] };
/** Most partners an alliance can pick. */
const PARTNERS = { frc: 3, ftc: 2 };

function parse(text: string | null): Board {
  try {
    const b = JSON.parse(text ?? "") as Partial<Board>;
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return { us: list(b.us), taken: list(b.taken) };
  } catch {
    return EMPTY;
  }
}

const never = () => () => {};

/** Ranks the teams still available by what your alliance needs. The choices stay in this browser. */
export function AlliancePicker(props: { program: Program; id: string; teams: PickTeam[]; source: string }) {
  // The saved choices can only be read in the browser.
  const ready = useSyncExternalStore(never, () => true, () => false);
  return ready ? <Picker {...props} /> : <p className="h-96 text-sm text-neutral-500">Loading…</p>;
}

function Picker({ program, id, teams, source }: { program: Program; id: string; teams: PickTeam[]; source: string }) {
  const key = `scouty:picks:${id}`;
  const [board, setBoard] = useState<Board>(() => {
    try {
      const saved = parse(localStorage.getItem(key));
      const known = new Set(teams.map((t) => String(t.team)));
      return { us: saved.us.filter((t) => known.has(t)), taken: saved.taken.filter((t) => known.has(t)) };
    } catch {
      return EMPTY;
    }
  });
  const [sort, setSort] = useState<PickSort>("fit");

  const save = (next: Board) => {
    setBoard(next);
    try {
      if (next.us.length || next.taken.length) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {} // storage is blocked: the choices last until the page closes
  };

  const stat = program === "frc" ? "EPA" : "OPR";
  const cols = (
    [
      ["total", program === "frc" ? "EPA" : "npOPR"],
      ["auto", "Auto"],
      ["teleop", program === "frc" ? "Teleop" : "TeleOp"],
      ["endgame", "Endgame"],
    ] as [PrepKey, string][]
  ).filter(([k]) => teams.some((t) => t.v[k] !== null));
  const partName = (k: PartKey) => cols.find(([c]) => c === k)![1].toLowerCase();
  const cutoffs = useMemo(
    () => Object.fromEntries((["total", "auto", "teleop", "endgame"] as const).map((k) => [k, cutoffsOf(teams.map((t) => t.v[k]))])),
    [teams],
  );
  const find = (t: string) => teams.find((x) => String(x.team) === t)!;
  const us = board.us.map(find);
  const weak = us.length ? weakestPart(teams, us) : null;
  const gone = teams.filter((t) => board.us.includes(String(t.team)) || board.taken.includes(String(t.team))).map((t) => t.team);
  const list = rankPicks(teams, gone, us.length ? sort : sort === "fit" ? "total" : sort, weak);
  const full = us.length > PARTNERS[program];
  const total = us.every((t) => t.v.total !== null) ? us.reduce((n, t) => n + t.v.total!, 0) : null;
  const ranked = teams.some((t) => t.rank !== null);
  const chip = "rounded-md px-2.5 py-1 text-sm";
  const act = "rounded-md bg-white/10 px-2 py-1 text-xs hover:bg-white/20 disabled:opacity-40";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-col gap-1 text-xs text-neutral-400">
          Your team
          <select
            value={board.us[0] ?? ""}
            onChange={(e) => save({ us: e.target.value ? [e.target.value] : [], taken: board.taken.filter((t) => t !== e.target.value) })}
            className="max-w-full rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none"
          >
            <option value="">Pick your team…</option>
            {[...teams]
              .sort((a, b) => compareTeams(a.team, b.team))
              .map((t) => (
                <option key={t.team} value={String(t.team)}>
                  {t.team} {t.name}
                </option>
              ))}
          </select>
        </label>
        {(board.us.length > 0 || board.taken.length > 0) && (
          <button type="button" onClick={() => save(EMPTY)} className="rounded-md px-2 py-1.5 text-sm text-neutral-400 hover:bg-white/5 hover:text-neutral-100">
            Start over
          </button>
        )}
      </div>

      {us.length > 0 && (
        <div className="space-y-2 rounded-lg border border-sky-400/30 bg-sky-400/10 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Your alliance</span>
            {us.map((t, i) => (
              <span key={t.team} className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5">
                {t.team}
                {i > 0 && (
                  <button type="button" aria-label={`Remove ${t.team} from your alliance`} onClick={() => save({ ...board, us: board.us.filter((x) => x !== String(t.team)) })} className="px-1 text-neutral-400 hover:text-neutral-100">
                    ✕
                  </button>
                )}
              </span>
            ))}
            {total !== null && <span title={precise(total)} className="text-neutral-300">Combined {stat}: {fmt(total)}</span>}
          </div>
          {weak && !full && (
            <p className="text-neutral-300">
              Compared with the other teams here, {us.length > 1 ? "your alliance" : "your team"} is weakest in <strong className="text-neutral-100">{partName(weak)}</strong>. Best fit counts that part twice.
            </p>
          )}
          {!weak && <p className="text-neutral-300">Your team has no stats yet, so best fit is the same as overall.</p>}
        </div>
      )}

      {board.taken.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-neutral-400">
          Taken:
          {board.taken.map((t) => (
            <button key={t} type="button" title="Make available again" aria-label={`Make ${t} available again`} onClick={() => save({ ...board, taken: board.taken.filter((x) => x !== t) })} className="rounded-md bg-white/5 px-2 py-0.5 line-through hover:bg-white/10 hover:no-underline">
              {t}
            </button>
          ))}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm text-neutral-400">Sort by</span>
        {([...(us.length ? [["fit", "Best fit"]] : []), ...cols.map(([k, l]) => [k, k === "total" ? "Overall" : l])] as [PickSort, string][]).map(([k, label]) => {
          const on = sort === k || (!us.length && sort === "fit" && k === "total");
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setSort(k)} className={`${chip} ${on ? "bg-white/15 text-white" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}>
              {label}
            </button>
          );
        })}
      </div>

      <div className="-mx-4 overflow-x-auto sm:mx-0">
        <table className="w-full min-w-max border-collapse text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-neutral-400">
              <th className="border-b border-white/10 px-2 py-2 text-left font-medium">Team</th>
              {cols.map(([k, label]) => (
                <th key={k} className="border-b border-white/10 px-2 py-2 text-right font-medium">{label}</th>
              ))}
              {ranked && <th className="border-b border-white/10 px-2 py-2 text-right font-medium">Rank</th>}
              <th className="border-b border-white/10 px-2 py-2 text-right font-medium">W-L-T</th>
              <th className="sticky right-0 border-b border-white/10 bg-[#12141a] px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {list.map((t) => (
              <tr key={t.team} className="hover:bg-white/[0.03]">
                <td className="max-w-32 truncate border-b border-white/5 px-2 py-1.5 sm:max-w-72">
                  <Link href={`/${program}/team/${teamNumberOf(t.team)}`} className="text-sky-300 hover:underline">
                    {t.team}
                  </Link>{" "}
                  <span className="text-neutral-400">{t.name}</span>
                </td>
                {cols.map(([k]) => (
                  <td key={k} className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums">
                    {t.v[k] === null ? <span className="text-neutral-500">–</span> : <Tinted tier={tierOf(t.v[k], cutoffs[k])} v={t.v[k]}>{fmt(t.v[k])}</Tinted>}
                  </td>
                ))}
                {ranked && <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-400">{t.rank ?? "–"}</td>}
                <td className="border-b border-white/5 px-2 py-1.5 text-right tabular-nums text-neutral-400">{t.record ?? "–"}</td>
                <td className="sticky right-0 whitespace-nowrap border-b border-white/5 bg-[#12141a] px-2 py-1.5 text-right">
                  {us.length > 0 && (
                    <button type="button" disabled={full} aria-label={`Pick ${t.team}`} onClick={() => save({ ...board, us: [...board.us, String(t.team)] })} className={`${act} mr-1.5`}>
                      Pick
                    </button>
                  )}
                  <button type="button" aria-label={`Mark ${t.team} as taken`} onClick={() => save({ ...board, taken: [...board.taken, String(t.team)] })} className={act}>
                    Taken
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {cutoffs.total && <PercentileKey note="among the teams at this event" />}
      <p className="text-xs text-neutral-400">
        {stat} from {source}. It can&apos;t tell you about reliability, defense or how well two robots work together, so talk to your scouts too. Your choices are saved only in this browser.
      </p>
    </div>
  );
}
