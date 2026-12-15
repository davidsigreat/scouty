import { compareTeams, type TeamId } from "@/lib/team-id";
import type { NAlliance, NMatch } from "./types";

/**
 * Build a playoff bracket from match results alone, so it works for any format:
 * FRC 8-alliance double elimination (2023+), FTC 6-alliance double elimination, and older
 * best-of-3 single elimination.
 *
 * - A series is every game with the same `series` id (replays and best-of-3 games collapse).
 * - Upper bracket: both alliances unbeaten. Lower: both have lost. Mixed (or finals level): finals.
 * - Round = 1 + the latest round either alliance played before. Lines follow the winners.
 */

export type BracketSide = {
  allianceId: string;
  seed: number | null;
  /** Alliance captain, for the logo on the card. */
  captain: TeamId | null;
  teams: TeamId[];
  scores: (number | null)[];
};

export type BracketSeries = {
  id: string;
  label: string;
  /** Slug of the series' first game, for linking to its match page. */
  slug: string;
  order: number;
  section: "upper" | "lower" | "finals";
  round: number;
  sides: [BracketSide, BracketSide];
  winner: 0 | 1 | null;
  x: number;
  y: number;
};

export type Bracket = {
  series: BracketSeries[];
  links: { from: string; to: string }[];
  width: number;
  height: number;
  labels: { x: number; y: number; text: string; heading?: boolean }[];
  outcomes: Record<string, { seed: number | null; status: string; wins: number; losses: number }>;
  doubleElim: boolean;
};

export const CARD_W = 232;
export const CARD_H = 76;
const GAP_X = 44;
const SLOT = CARD_H + 18;
const COLUMN_LABEL_H = 26;
const SECTION_TITLE_H = 30;
const SECTION_GAP = 28;

export function buildBracket(matches: NMatch[], alliances: NAlliance[]): Bracket | null {
  const playoff = matches.filter((m) => m.level === "playoff" && m.series);
  if (!playoff.length) return null;

  const seedOf = new Map<TeamId, number>();
  for (const a of alliances) {
    for (const t of [...a.teams, ...(a.backup ? [a.backup] : [])]) seedOf.set(t, a.seed);
  }
  const allianceOf = (teams: TeamId[]) => {
    const seed = teams.map((t) => seedOf.get(t)).find((s) => s !== undefined);
    return seed !== undefined ? { id: `#${seed}`, seed } : { id: [...teams].sort(compareTeams).join("-"), seed: null };
  };

  // 1. Group games into series, in order of their first game.
  const groups = new Map<string, NMatch[]>();
  for (const m of [...playoff].sort((a, b) => a.order - b.order)) {
    groups.set(m.series!, [...(groups.get(m.series!) ?? []), m]);
  }

  const losses = new Map<string, number>();
  const wins = new Map<string, number>();
  const last = new Map<string, { id: string; won: boolean | null }>();
  const byId = new Map<string, BracketSeries>();
  const links: Bracket["links"] = [];
  const finalsPairs: string[] = [];
  const all: BracketSeries[] = [];

  for (const [id, games] of groups) {
    const first = games[0];
    const a = allianceOf(first.red);
    const b = allianceOf(first.blue);
    const captain = (seed: number | null, teams: TeamId[]) => alliances.find((x) => seed !== null && x.seed === seed)?.teams[0] ?? teams[0] ?? null;
    const sides: [BracketSide, BracketSide] = [
      { allianceId: a.id, seed: a.seed, captain: captain(a.seed, first.red), teams: first.red, scores: [] },
      { allianceId: b.id, seed: b.seed, captain: captain(b.seed, first.blue), teams: first.blue, scores: [] },
    ];

    let winsA = 0;
    let winsB = 0;
    for (const g of games) {
      if (g.redScore === null || g.blueScore === null) continue;
      const redIsA = allianceOf(g.red).id === a.id;
      const [sa, sb] = redIsA ? [g.redScore, g.blueScore] : [g.blueScore, g.redScore];
      sides[0].scores.push(sa);
      sides[1].scores.push(sb);
      if (sa > sb) winsA++;
      else if (sb > sa) winsB++;
    }
    const need = first.winsNeeded;
    const winner: 0 | 1 | null = winsA >= need ? 0 : winsB >= need ? 1 : null;

    // 2. Which part of the bracket?
    const la = losses.get(a.id) ?? 0;
    const lb = losses.get(b.id) ?? 0;
    const pair = [a.id, b.id].sort().join("|");
    const section: BracketSeries["section"] =
      first.finalsLevel || finalsPairs.includes(pair) || (la === 0) !== (lb === 0)
        ? "finals"
        : la === 0
          ? "upper"
          : "lower";
    if (section === "finals") finalsPairs.push(pair);

    // 3. Round = after the latest series either alliance came from.
    const prev = [last.get(a.id), last.get(b.id)];
    const round = 1 + Math.max(0, ...prev.map((p) => (p ? byId.get(p.id)!.round : 0)));

    const s: BracketSeries = {
      id,
      label: first.seriesLabel ?? id,
      slug: first.slug,
      order: first.order,
      section,
      round,
      sides,
      winner,
      x: 0,
      y: 0,
    };
    byId.set(id, s);
    all.push(s);

    // 4. Draw a line from each series an alliance *won* to get here (within the same section, or into the finals).
    for (const p of prev) {
      if (!p?.won) continue;
      const from = byId.get(p.id)!;
      if (from.section === section || section === "finals") links.push({ from: p.id, to: id });
    }

    // 5. Record results.
    sides.forEach((side, i) => {
      const won = winner === null ? null : winner === i;
      last.set(side.allianceId, { id, won });
      if (won === true) wins.set(side.allianceId, (wins.get(side.allianceId) ?? 0) + 1);
      if (won === false) losses.set(side.allianceId, (losses.get(side.allianceId) ?? 0) + 1);
    });
  }

  const doubleElim = all.some((s) => s.section === "lower");

  // 6. Layout. Upper and lower brackets each get dense columns (one per round they use), so the
  //    lower bracket starts at the left edge; finals go in a column after everything else.
  //    y comes from the winners feeding in; first-round series stack in match order.
  const colMaps = new Map<string, number[]>();
  for (const sec of ["upper", "lower"] as const) {
    colMaps.set(sec, [...new Set(all.filter((s) => s.section === sec).map((s) => s.round))].sort((x, y) => x - y));
  }
  const nonFinalCols = Math.max(colMaps.get("upper")!.length, colMaps.get("lower")!.length);
  const finalsRounds = [...new Set(all.filter((s) => s.section === "finals").map((s) => s.round))].sort((x, y) => x - y);
  const colOf = (s: BracketSeries) =>
    s.section === "finals" ? nonFinalCols + finalsRounds.indexOf(s.round) : colMaps.get(s.section)!.indexOf(s.round);
  for (const s of all) s.x = colOf(s) * (CARD_W + GAP_X);

  const place = (members: BracketSeries[], sameSection: (s: BracketSeries) => boolean) => {
    let cursor = 0;
    const taken = new Map<number, number[]>(); // column -> used y's
    for (const s of [...members].sort((p, q) => p.round - q.round || p.order - q.order)) {
      const feeders = links.filter((l) => l.to === s.id).map((l) => byId.get(l.from)!).filter(sameSection);
      let y = feeders.length ? feeders.reduce((sum, f) => sum + f.y, 0) / feeders.length : cursor++ * SLOT;
      const col = colOf(s);
      const used = taken.get(col) ?? [];
      while (used.some((u) => Math.abs(u - y) < SLOT - 1)) y += SLOT;
      used.push(y);
      taken.set(col, used);
      cursor = Math.max(cursor, Math.ceil(y / SLOT + 0.001));
      s.y = y;
    }
  };

  const upper = all.filter((s) => s.section !== "lower");
  const lower = all.filter((s) => s.section === "lower");
  place(upper, (f) => f.section !== "lower");
  place(lower, (f) => f.section === "lower");

  const labels: Bracket["labels"] = [];
  const offset = (members: BracketSeries[], top: number, title: string | null) => {
    if (!members.length) return top;
    if (title) labels.push({ x: 0, y: top, text: title, heading: true });
    const labelY = top + (title ? SECTION_TITLE_H : 0);
    const cols = new Map<number, string>();
    for (const s of members) cols.set(s.x, s.section === "finals" ? "Finals" : `Round ${s.round}`);
    for (const [x, text] of cols) labels.push({ x, y: labelY, text });
    const contentTop = labelY + COLUMN_LABEL_H;
    const minY = Math.min(...members.map((s) => s.y));
    for (const s of members) s.y = s.y - minY + contentTop;
    return Math.max(...members.map((s) => s.y)) + CARD_H;
  };

  const upperBottom = offset(upper, 0, doubleElim ? "Upper bracket" : null);
  const bottom = offset(lower, upperBottom + SECTION_GAP, "Lower bracket");

  // 7. What happened to each alliance.
  const outcomes: Bracket["outcomes"] = {};
  const finals = all.filter((s) => s.section === "finals");
  const lastFinal = finals[finals.length - 1];
  for (const s of all) {
    for (const side of s.sides) {
      const id = side.allianceId;
      const l = last.get(id)!;
      const lost = losses.get(id) ?? 0;
      let status = "Playing";
      if (lastFinal && l.id === lastFinal.id && lastFinal.winner !== null) {
        status = l.won ? "Winner" : "Finalist";
      } else if (l.won === false && (!doubleElim || lost >= 2)) {
        status = `Eliminated in ${byId.get(l.id)!.label}`;
      }
      outcomes[id] = { seed: side.seed, status, wins: wins.get(id) ?? 0, losses: lost };
    }
  }

  return {
    series: all,
    links,
    width: Math.max(...all.map((s) => s.x)) + CARD_W,
    height: bottom,
    labels,
    outcomes,
    doubleElim,
  };
}
