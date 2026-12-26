import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { eventLife } from "@/lib/ftc-life";
import { matchId, matchOfId, type FtcLevel } from "@/lib/ftc-convert";
import { ftcEventHead, ftcMatchScores, type FtcEventHead } from "@/lib/ftc-first";
import { sbMatchPrediction, type MatchPrediction } from "@/lib/statbotics";
import { teamIdFromKey, type TeamId } from "@/lib/team-id";
import { frcMatch } from "@/lib/frc-first";
import { humanize } from "@/lib/humanize";
import { loadFtcEvent } from "./ftc";
import type { NLink } from "./types";

/** One match, program-neutral. */
export type MatchDetail = {
  title: string;
  time: string | null; // ISO
  red: { teams: TeamId[]; score: number | null };
  blue: { teams: TeamId[]; score: number | null };
  winner: "red" | "blue" | "tie" | null;
  /** Score breakdown rows, in the source's order. */
  breakdown: { label: string; red: Cell; blue: Cell }[];
  videos: { label: string; youtubeId: string | null; url: string }[];
  prediction: MatchPrediction | null;
  external: NLink[];
};
export type Cell = number | string | boolean | null;

/* ---------- helpers ---------- */

const cell = (v: unknown): Cell =>
  typeof v === "number" || typeof v === "string" || typeof v === "boolean" ? v : v === null || v === undefined ? null : JSON.stringify(v);

/** Flatten {a: 1, hub: {x: 2}} into rows "A", "Hub: X". */
function flatten(red: Record<string, unknown>, blue: Record<string, unknown>, prefix = ""): MatchDetail["breakdown"] {
  const rows: MatchDetail["breakdown"] = [];
  const keys = [...new Set([...Object.keys(red ?? {}), ...Object.keys(blue ?? {})])];
  for (const k of keys) {
    const r = red?.[k];
    const b = blue?.[k];
    const label = prefix ? `${prefix}: ${humanize(k)}` : humanize(k);
    if ((r && typeof r === "object" && !Array.isArray(r)) || (b && typeof b === "object" && !Array.isArray(b))) {
      rows.push(...flatten((r ?? {}) as Record<string, unknown>, (b ?? {}) as Record<string, unknown>, label));
    } else {
      rows.push({ label, red: cell(r), blue: cell(b) });
    }
  }
  return rows;
}

const winnerOf = (red: number | null, blue: number | null): MatchDetail["winner"] =>
  red === null || blue === null ? null : red > blue ? "red" : blue > red ? "blue" : "tie";

/* ---------- FRC (FIRST and TBA, with a Statbotics prediction) ---------- */

export function frcTitle(m: { comp_level: string; set_number: number; match_number: number }, year: number): string {
  if (m.comp_level === "qm") return `Qualification ${m.match_number}`;
  if (m.comp_level === "f") return `Final ${m.match_number}`;
  if (m.comp_level === "sf" && year >= 2023) return `Playoff match ${m.set_number}${m.match_number > 1 ? ` (replay ${m.match_number - 1})` : ""}`;
  const name = { ef: "Eighthfinal", qf: "Quarterfinal", sf: "Semifinal" }[m.comp_level] ?? m.comp_level.toUpperCase();
  return `${name} ${m.set_number}, game ${m.match_number}`;
}

export async function loadFrcMatch(matchKey: string): Promise<MatchDetail | null> {
  const [m, prediction] = await Promise.all([frcMatch(matchKey), sbMatchPrediction(matchKey)]);
  if (!m) return null;
  const year = Number(m.event_key.slice(0, 4));
  const score = (s: number) => (s >= 0 ? s : null);
  const red = { teams: m.alliances.red.team_keys.map(teamIdFromKey), score: score(m.alliances.red.score) };
  const blue = { teams: m.alliances.blue.team_keys.map(teamIdFromKey), score: score(m.alliances.blue.score) };
  const t = m.actual_time ?? m.time;
  return {
    title: frcTitle(m, year),
    time: t ? new Date(t * 1000).toISOString() : null,
    red,
    blue,
    winner: m.winning_alliance ? m.winning_alliance : winnerOf(red.score, blue.score),
    breakdown: m.score_breakdown ? flatten(m.score_breakdown.red, m.score_breakdown.blue) : [],
    videos: (m.videos ?? []).map((v, i) =>
      v.type === "youtube"
        ? { label: `Video ${i + 1}`, youtubeId: v.key.split("?")[0], url: `https://www.youtube.com/watch?v=${v.key}` }
        : { label: `${v.type} video`, youtubeId: null, url: v.type === "tba" ? `https://www.thebluealliance.com/match/${matchKey}` : "#" },
    ),
    prediction,
    external: [
      { label: "TBA", url: `https://www.thebluealliance.com/match/${matchKey}` },
      { label: "Statbotics", url: `https://statbotics.popcornpenguins.com/match/${matchKey}` },
    ],
  };
}

/* ---------- FTC (FIRST) ---------- */

/** Fields that say nothing about the score. */
const NOT_A_SCORE = new Set(["alliance", "team"]);
type Sides = { red: Record<string, unknown>; blue: Record<string, unknown> };

/** Every match's score breakdown. Saved by the event's `head`, like the event itself. */
async function cachedFtcScores(head: FtcEventHead): Promise<Record<number, Sides>> {
  "use cache: remote";
  cacheTag(`ftc-event:${head.season}:${head.code}`);
  const life = eventLife(head, head.scored, Date.now());
  // A new result changes the head, so there's no need to look again before that.
  cacheLife({ ...life, revalidate: Math.max(life.revalidate, 60 * 60) });
  return Object.fromEntries(await ftcMatchScores(head));
}

export function ftcTitle(m: { level: FtcLevel; series: number; matchNum: number }): string {
  switch (m.level) {
    case "Quals":
      return `Qualification ${m.matchNum}`;
    case "DoubleElim":
      return `Playoff match ${m.series}${m.matchNum > 1 ? ` (replay ${m.matchNum - 1})` : ""}`;
    case "Finals":
      return `Final ${m.matchNum}`;
    case "Semis":
      return `Semifinal ${m.series}, game ${m.matchNum}`;
  }
}

export async function loadFtcMatch(season: number, code: string, id: number): Promise<MatchDetail | null> {
  const [ev, head] = await Promise.all([loadFtcEvent(season, code), ftcEventHead(season, code)]);
  const m = ev?.matches.find((x) => x.slug === String(id));
  if (!m || !head) return null;
  const at = matchOfId(id);
  const all = m.redScore === null ? {} : await cachedFtcScores(head);
  // At an event with only a final, FIRST lists its scores as the first match of a bracket.
  const scores = all[id] ?? (at.level === "Finals" ? all[matchId("DoubleElim", 1, at.matchNum)] : undefined);
  const trim = (s: Record<string, unknown>) => Object.fromEntries(Object.entries(s).filter(([k]) => !NOT_A_SCORE.has(k)));
  return {
    title: `${ftcTitle(at)} · ${m.label}`,
    time: m.time,
    red: { teams: m.red, score: m.redScore },
    blue: { teams: m.blue, score: m.blueScore },
    winner: winnerOf(m.redScore, m.blueScore),
    breakdown: scores ? flatten(trim(scores.red), trim(scores.blue)) : [],
    videos: [],
    prediction: null,
    external: [
      { label: "FIRST", url: `https://ftc-events.firstinspires.org/${season}/${code}` },
      { label: "FTCScout", url: `https://ftcscout.org/events/${season}/${code}/matches?scores=${id}` },
    ],
  };
}
