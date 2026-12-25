import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { eventLife, LIVE_LIFE } from "@/lib/ftc-life";
import { gql, QUICK } from "@/lib/ftcscout";
import { ftcAllianceScoreType, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { sbMatchPrediction, type MatchPrediction } from "@/lib/statbotics";
import { teamIdFromKey, type TeamId } from "@/lib/team-id";
import { tbaMatch } from "@/lib/tba";
import { humanize } from "@/lib/humanize";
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

/* ---------- FRC (TBA + Statbotics prediction) ---------- */

export function frcTitle(m: { comp_level: string; set_number: number; match_number: number }, year: number): string {
  if (m.comp_level === "qm") return `Qualification ${m.match_number}`;
  if (m.comp_level === "f") return `Final ${m.match_number}`;
  if (m.comp_level === "sf" && year >= 2023) return `Playoff match ${m.set_number}${m.match_number > 1 ? ` (replay ${m.match_number - 1})` : ""}`;
  const name = { ef: "Eighthfinal", qf: "Quarterfinal", sf: "Semifinal" }[m.comp_level] ?? m.comp_level.toUpperCase();
  return `${name} ${m.set_number}, game ${m.match_number}`;
}

export async function loadFrcMatch(matchKey: string): Promise<MatchDetail | null> {
  const [m, prediction] = await Promise.all([tbaMatch(matchKey), sbMatchPrediction(matchKey)]);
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

/* ---------- FTC (FTCScout) ---------- */

type TypeRef = { kind: string; name: string | null; ofType: TypeRef | null };

/** Scalar fields of the season's alliance score type (they differ every season), or null if FTCScout has none. */
async function ftcScoreFields(season: number): Promise<string[] | null> {
  "use cache: remote";
  cacheLife("days");
  const data = await gql<{ __type: { fields: { name: string; type: TypeRef }[] } | null }>(
    `query($n: String!) { __type(name: $n) { fields { name type { kind name ofType { kind name ofType { kind name } } } } } }`,
    { n: ftcAllianceScoreType(season) },
  );
  if (!data.__type) return null;
  const leaf = (t: TypeRef): TypeRef => (t.kind === "NON_NULL" && t.ofType ? leaf(t.ofType) : t);
  const skip = new Set(["season", "eventCode", "matchId", "alliance"]);
  return data.__type.fields
    .filter((f) => !skip.has(f.name) && ["SCALAR", "ENUM"].includes(leaf(f.type).kind))
    .map((f) => f.name);
}

type FtcRawMatch = {
  id: number;
  description: string;
  tournamentLevel: string;
  series: number;
  matchNum: number;
  scheduledStartTime: string | null;
  actualStartTime: string | null;
  teams: { teamNumber: number; alliance: "Red" | "Blue" | "Solo"; station: string }[];
  scores: { red?: Record<string, unknown>; blue?: Record<string, unknown> } | null;
};

async function cachedFtcEventMatchesFull(season: number, code: string): Promise<FtcRawMatch[] | null> {
  "use cache: remote";
  cacheTag(`ftc-event:${season}:${code}`);
  const fields = await ftcScoreFields(season);
  const type = `MatchScores${season}${ftcSeasonTypeSuffix(season)}`;
  const parts = fields?.join(" ") ?? "totalPoints";
  const scores = `... on ${type} { red { ${parts} } blue { ${parts} } }`;
  const data = await gql<{ eventByCode: { start: string; end: string; matches: FtcRawMatch[] } | null }>(
    `query($s: Int!, $c: String!) {
      eventByCode(season: $s, code: $c) {
        start end
        matches {
          id description tournamentLevel series matchNum scheduledStartTime actualStartTime
          teams { teamNumber alliance station }
          scores { ${scores} }
        }
      }
    }`,
    { s: season, c: code },
    QUICK,
  );
  const ev = data.eventByCode;
  const scored = ev?.matches.some((m) => m.scores) ?? false;
  cacheLife(ev ? eventLife(ev, scored, Date.now()) : LIVE_LIFE);
  return data.eventByCode?.matches ?? null;
}

export function ftcTitle(m: Pick<FtcRawMatch, "tournamentLevel" | "series" | "matchNum">): string {
  switch (m.tournamentLevel) {
    case "Quals":
      return `Qualification ${m.matchNum}`;
    case "DoubleElim":
      return `Playoff match ${m.series}${m.matchNum > 1 ? ` (replay ${m.matchNum - 1})` : ""}`;
    case "Finals":
      return `Final ${m.matchNum}`;
    default:
      return `Semifinal ${m.series}, game ${m.matchNum}`;
  }
}

export async function loadFtcMatch(season: number, code: string, id: number): Promise<MatchDetail | null> {
  const matches = await cachedFtcEventMatchesFull(season, code);
  const m = matches?.find((x) => x.id === id);
  if (!m || m.teams.some((t) => t.alliance === "Solo")) return null; // at a remote event, a team played alone
  const side = (a: "Red" | "Blue") =>
    m.teams
      .filter((t) => t.alliance === a)
      .sort((x, y) => x.station.localeCompare(y.station))
      .map((t) => t.teamNumber);
  const total = (s?: Record<string, unknown>) => (typeof s?.totalPoints === "number" ? s.totalPoints : null);
  const red = { teams: side("Red"), score: total(m.scores?.red) };
  const blue = { teams: side("Blue"), score: total(m.scores?.blue) };
  return {
    title: `${ftcTitle(m)} · ${m.description}`,
    time: m.actualStartTime ?? m.scheduledStartTime,
    red,
    blue,
    winner: winnerOf(red.score, blue.score),
    breakdown: m.scores?.red && m.scores?.blue ? flatten(m.scores.red, m.scores.blue) : [],
    videos: [],
    prediction: null,
    external: [{ label: "FTCScout", url: `https://ftcscout.org/events/${season}/${code}/matches?scores=${id}` }],
  };
}
