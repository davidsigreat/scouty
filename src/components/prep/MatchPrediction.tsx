"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";
import { TeamInput } from "@/components/prep/TeamInput";
import { fmt, precise } from "@/lib/format";
import { ALLIANCE_SIZE, allianceSum, winChance, type PrepKey, type PrepTeam } from "@/lib/prep/predict";
import { teamNumberOf, type TeamId } from "@/lib/team-id";

/** A team to choose in an event's match prediction. */
export type TeamOption = { team: TeamId; name: string };

type Program = "frc" | "ftc";
type Color = "red" | "blue";
type Loaded = PrepTeam | "loading" | "none" | "error";

const TONE = {
  red: { box: "border-red-500/40 bg-red-500/10", text: "text-red-300", strong: "text-red-200" },
  blue: { box: "border-sky-500/40 bg-sky-500/10", text: "text-sky-300", strong: "text-sky-200" },
};
const RESULT = { W: "bg-emerald-500/20 text-emerald-200", L: "bg-red-500/20 text-red-200", T: "bg-white/10 text-neutral-200" };

const pad = (list: TeamId[], size: number) => Array.from({ length: size }, (_, i) => (list[i] === undefined ? "" : String(list[i])));

/**
 * Two alliances side by side: win chance, expected points and each team's season. With `editable`,
 * the teams can be typed in, or chosen from `options`, and are kept in the address (?red=1,2&blue=3,4).
 */
export function MatchPrediction({
  program,
  season,
  spread,
  red,
  blue,
  editable = false,
  options,
  showChance = true,
}: {
  program: Program;
  season: string;
  /** FRC: how spread out this season's scores are. */
  spread: number | null;
  red: TeamId[];
  blue: TeamId[];
  editable?: boolean;
  options?: TeamOption[];
  showChance?: boolean;
}) {
  const size = ALLIANCE_SIZE[program];
  const [text, setText] = useState(() => ({ red: pad(red, size), blue: pad(blue, size) }));
  const [teams, setTeams] = useState(text);
  const [data, setData] = useState<Record<string, Loaded>>({});
  const asked = useRef(new Set<string>());

  // Use what's typed once it pauses, so "2", "22", "225"... aren't looked up.
  useEffect(() => {
    if (!editable) return;
    const t = setTimeout(() => setTeams(text), 600);
    return () => clearTimeout(t);
  }, [text, editable]);

  useEffect(() => {
    for (const id of [...teams.red, ...teams.blue]) {
      // Extra robots ("4414B") have no stats of their own.
      if (!/^\d+$/.test(id) || asked.current.has(id)) continue;
      asked.current.add(id);
      fetch(`/api/teams/${program}/prep?team=${id}`)
        .then(async (r): Promise<Loaded> => (r.ok ? ((await r.json()) as PrepTeam) : r.status === 404 ? "none" : "error"))
        .catch((): Loaded => "error")
        .then((d) => setData((cur) => ({ ...cur, [id]: d })));
    }
    if (!editable) return;
    const q = (["red", "blue"] as const).flatMap((c) => {
      const list = teams[c].filter(Boolean);
      return list.length ? [`${c}=${list.join(",")}`] : [];
    });
    window.history.replaceState(null, "", q.length ? `?${q.join("&")}` : window.location.pathname);
  }, [teams, program, editable]);

  const retry = (id: string) => {
    asked.current.delete(id);
    setData((cur) => ({ ...cur, [id]: "loading" }));
    setTeams((cur) => ({ ...cur }));
  };
  const type = (color: Color, i: number, value: string) =>
    setText((cur) => ({ ...cur, [color]: cur[color].map((t, k) => (k === i ? value.replace(/\D/g, "").slice(0, 6).replace(/^0+/, "") : t)) }));

  const rows: [PrepKey, string][] = [
    ["total", "Expected points"],
    ["auto", "Auto"],
    ["teleop", program === "frc" ? "Teleop" : "TeleOp"],
    ...(program === "frc" ? ([["endgame", "Endgame"]] as [PrepKey, string][]) : []),
  ];
  const ids = [...teams.red, ...teams.blue].filter(Boolean);
  const repeated = [...new Set(ids.filter((t, i) => ids.indexOf(t) !== i))];
  const side = (c: Color) => {
    const found = teams[c].map((t) => data[t]);
    const ready = found.filter((d): d is PrepTeam => typeof d === "object");
    return ready.length === size ? ready : null;
  };
  const sides = { red: side("red"), blue: side("blue") };
  const sum = (c: Color, key: PrepKey) => (sides[c] ? allianceSum(sides[c], key) : null);
  const chance = repeated.length ? null : winChance(program, sum("red", "total"), sum("blue", "total"), spread);
  const unplayed = [...(sides.red ?? []), ...(sides.blue ?? [])].filter((t) => t.v.total === null);
  const waiting = ids.some((t) => /^\d+$/.test(t) && (data[t] === undefined || data[t] === "loading"));
  const pct = chance === null ? null : Math.round(chance * 100);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {(["red", "blue"] as const).map((c) => (
          <section key={c} className={`min-w-0 rounded-xl border p-4 ${TONE[c].box}`}>
            <h3 className={`text-xs font-semibold uppercase tracking-wider ${TONE[c].text}`}>{c} alliance</h3>
            <ul className="mt-2 space-y-3">
              {teams[c].map((id, i) => {
                const d = data[id];
                const t = typeof d === "object" ? d : null;
                return (
                  <li key={i} className="min-w-0 text-sm">
                    <div className={`flex min-w-0 items-center gap-2 ${options ? "" : "max-sm:flex-wrap max-sm:gap-y-1"}`}>
                      {editable && options && (
                        <select
                          value={text[c][i]}
                          onChange={(e) => type(c, i, e.target.value)}
                          aria-label={`${c} team ${i + 1}`}
                          className="w-full min-w-0 rounded-md border border-white/15 bg-neutral-900 px-2 py-1.5 text-neutral-50 focus:border-sky-400 focus:outline-none"
                        >
                          <option value="">Team {i + 1}…</option>
                          {options.map((o) => (
                            <option key={o.team} value={o.team} disabled={String(o.team) !== text[c][i] && [...text.red, ...text.blue].includes(String(o.team))}>
                              {o.team} {o.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {editable && !options && (
                        <TeamInput
                          program={program}
                          value={text[c][i]}
                          taken={[...text.red.filter((_, k) => c !== "red" || k !== i), ...text.blue.filter((_, k) => c !== "blue" || k !== i)]}
                          label={`${c} team ${i + 1}`}
                          placeholder={`Team ${i + 1}`}
                          onType={(v) => type(c, i, v)}
                          onPick={(v) => {
                            // A chosen team is final, so don't wait for typing to pause.
                            const next = { ...text, [c]: text[c].map((x, k) => (k === i ? v : x)) };
                            setText(next);
                            setTeams(next);
                          }}
                        />
                      )}
                      {id && (t || options || !editable) && (
                        <Link href={`/${program}/team/${teamNumberOf(id)}`} className={`hover:underline ${options ? "shrink-0" : "truncate"}`}>
                          {!editable && <span className="font-semibold text-neutral-50">{id} </span>}
                          <span className="text-neutral-300">{options ? "View" : t?.name || (editable && t ? "View team" : "")}</span>
                        </Link>
                      )}
                      {id && d === "none" && <span className="text-amber-200 peer-has-[[aria-expanded=true]]:hidden">No team {id}</span>}
                      {id && d === "error" && (
                        <button type="button" onClick={() => retry(id)} className="text-amber-200 hover:underline">
                          couldn&apos;t load, try again
                        </button>
                      )}
                      {/^\d+$/.test(id) && (d === undefined || d === "loading") && <span className="text-neutral-400">Loading…</span>}
                    </div>
                    {t && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-300">
                        {t.record ? <span className="tabular-nums">{t.record}</span> : <span>No official matches in {season}</span>}
                        {t.recent.length > 0 && (
                          <span className="flex items-center gap-1" title="Latest matches, newest first">
                            <span className="text-neutral-400">Last {t.recent.length}:</span>
                            {t.recent.map((m, k) => (
                              <span key={k} title={`${m.us}–${m.them}`} className={`rounded px-1 font-semibold ${RESULT[m.result]}`}>
                                {m.result}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {repeated.length > 0 && (
        <p role="alert" className="text-sm text-amber-300">
          Team {repeated.join(", ")} is in the match twice.
        </p>
      )}

      {showChance && pct !== null && (
        <div className="space-y-1.5" role="img" aria-label={`Red has a ${pct}% chance to win, blue ${100 - pct}%`}>
          <div className="flex justify-between text-lg font-bold tabular-nums">
            <span className="text-red-300">{pct}% win</span>
            <span className="text-sky-300">{100 - pct}% win</span>
          </div>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            <div className="bg-red-500/80" style={{ width: `${pct}%` }} />
            <div className="flex-1 bg-sky-500/80" />
          </div>
        </div>
      )}

      {(sides.red || sides.blue) && (
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-max border-collapse text-sm max-sm:text-[11px] max-sm:[&_td]:px-0.5 max-sm:[&_th]:px-0.5 max-sm:[&_th]:text-[11px]">
            <thead>
              <tr className="text-xs text-neutral-400">
                {teams.red.map((t, i) => (
                  <th key={i} className="px-2 py-1 text-right font-medium">{t}</th>
                ))}
                <th className="px-2 py-1 text-right font-semibold uppercase text-red-300">Red</th>
                <th className="px-2 py-1 text-center font-medium">EPA</th>
                <th className="px-2 py-1 text-left font-semibold uppercase text-sky-300">Blue</th>
                {teams.blue.map((t, i) => (
                  <th key={i} className="px-2 py-1 text-left font-medium">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([key, label]) => {
                const [r, b] = [sum("red", key), sum("blue", key)];
                const lead = r === null || b === null || r === b ? null : r > b ? "red" : "blue";
                const num = (v: number | null) => <span title={precise(v)}>{fmt(v)}</span>;
                const one = (c: Color, i: number) => (sides[c] ? num(sides[c][i].v[key]) : "—");
                return (
                  <tr key={key} className="border-t border-white/10 tabular-nums">
                    {teams.red.map((_, i) => (
                      <td key={i} className="px-2 py-1.5 text-right text-neutral-400">{one("red", i)}</td>
                    ))}
                    <td className={`px-2 py-1.5 text-right ${lead === "red" ? `font-bold ${TONE.red.strong}` : "text-neutral-200"}`}>{num(r)}</td>
                    <td className="px-2 py-1.5 text-center text-neutral-300">{label}</td>
                    <td className={`px-2 py-1.5 ${lead === "blue" ? `font-bold ${TONE.blue.strong}` : "text-neutral-200"}`}>{num(b)}</td>
                    {teams.blue.map((_, i) => (
                      <td key={i} className="px-2 py-1.5 text-neutral-400">{one("blue", i)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {unplayed.length > 0 && (
        <p className="text-sm text-neutral-300">
          No win chance yet, because {unplayed.map((t) => t.team).join(", ")} {unplayed.length === 1 ? "has" : "have"} no EPA for {season}.
        </p>
      )}
      {editable && !waiting && ids.length < size * 2 && (
        <p className="text-sm text-neutral-300">{options ? `Choose ${size} teams` : `Type ${size} team numbers`} for each alliance to see the win chance.</p>
      )}
      <p className="text-xs text-neutral-400">
        {program === "frc"
          ? `From each team's ${season} EPA, using Statbotics' win formula. It can't see a broken robot, a new strategy or defense.`
          : `From each team's ${season} EPA, without penalties. In a test on 2026–27 matches up to December, this picked the winner 74% of the time. It can't see a broken robot, a new strategy or defense.`}
      </p>
    </div>
  );
}
