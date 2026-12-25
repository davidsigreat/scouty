import "server-only";
import type { PreviewRow } from "@/lib/event/preview-rank";
import type { NEvent } from "@/lib/event/types";
import { ftcEpa } from "@/lib/ftc-epa/season";
import { currentSeasons } from "@/lib/seasons";
import { frcCurrentStats } from "@/lib/teams/frc";
import type { TeamId } from "@/lib/team-id";
import { captains, hasOdds, usualMatches } from "./odds";
import { ALLIANCE_SIZE } from "./predict";
import type { SimMatch, SimTeam } from "./simulate";

/** Everything the browser needs to work out the odds. The matches are played there, not on the server. */
export type OddsInput = {
  program: NEvent["program"];
  teams: (SimTeam & { name: string; /** Hasn't played this season, so its EPA is a guess. */ guessed: boolean; /** Rank right now. */ rank: number | null })[];
  matches: SimMatch[];
  /** Matches each team usually plays, for when there's no schedule. */
  perTeam: number;
  spread: number | null;
  /** Ranks counted as the top. */
  cut: number;
  /** Qualification matches left to play. Null without a schedule. */
  left: number | null;
};

/** Teams without an EPA are counted as this share of the event's average, like a new team. */
const NEW_TEAM = 0.75;
/** With fewer rated teams than this share, the odds would mostly be guesses. */
const MIN_RATED = 0.5;

async function bonusRatings(ev: NEvent): Promise<(team: TeamId) => number[] | undefined> {
  if (ev.program === "ftc") {
    const epa = await ftcEpa();
    return (t) => epa?.teams[Number(t)]?.slice(4);
  }
  const { teams } = await frcCurrentStats();
  return (t) => (typeof t === "number" ? teams[t]?.slice(7) as number[] | undefined : undefined);
}

/**
 * What it takes to work out where each team is likely to finish: EPA and the schedule. Null
 * when there's nothing left to predict, and "unrated" when too few teams have played this season.
 * `rows`: the teams' season so far. `bonuses`: whether bonus ranking points can be estimated from it.
 */
export async function loadOdds(ev: NEvent, rows: PreviewRow[], spread: number | null, bonuses: boolean): Promise<OddsInput | "unrated" | null> {
  const { today } = await currentSeasons();
  if (!hasOdds(ev, today)) return null;
  const quals = ev.matches.filter((m) => m.level === "qual");
  const left = quals.filter((m) => m.redScore === null || m.blueScore === null).length;
  if (quals.length && !left) return null;
  // Once there's a schedule, teams that aren't on it didn't come.
  const playing = new Set(quals.flatMap((m) => [...m.red, ...m.blue]));
  const list = rows.filter((r) => !playing.size || playing.has(r.team));
  const rated = list.filter((r) => r.v.total !== null);
  if (!rated.length || rated.length < list.length * MIN_RATED) return "unrated";
  if (list.length < ALLIANCE_SIZE[ev.program] * 2) return null;

  const bonusOf = bonuses ? await bonusRatings(ev) : () => undefined;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const usual = NEW_TEAM * mean(rated.map((r) => r.v.total!));
  const known = rated.flatMap((r) => bonusOf(r.team) ?? []);
  const kinds = known.length ? bonusOf(rated.find((r) => bonusOf(r.team))!.team)!.length : 0;
  const usualBonus = Array.from({ length: kinds }, (_, i) => mean(known.filter((_, k) => k % kinds === i)));

  const ranks = new Map(ev.rankings.map((r) => [r.team, r.rank]));
  return {
    program: ev.program,
    teams: list.map((r) => ({
      team: r.team,
      name: r.name,
      epa: r.v.total ?? usual,
      bonus: bonusOf(r.team) ?? usualBonus,
      guessed: r.v.total === null,
      rank: ranks.get(r.team) ?? null,
    })),
    // Only what the simulation reads, to keep the page small.
    matches: quals.map(({ red, blue, surrogates, redScore, blueScore, redBonus, blueBonus }) => ({ red, blue, surrogates, redScore, blueScore, redBonus, blueBonus })),
    perTeam: usualMatches(ev.program, ev.kind.code),
    spread,
    cut: captains(ev.program, list.length),
    left: quals.length ? left : null,
  };
}
