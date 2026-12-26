import { allianceAward } from "./event/awards.ts";
import { toUtc } from "./ftc-convert.ts";
import type { TbaAlliance, TbaAward, TbaMatchFull, TbaRankings, TbaTeam } from "./tba.ts";

/**
 * Turns FIRST's FRC data into the shapes The Blue Alliance uses, so pages needn't care which of the two
 * it came from, and addresses such as /matches/sf5m1 stay the same.
 */

export type RawFrcEvent = {
  code: string;
  name: string;
  allianceCount: string | null;
  venue: string | null;
  city: string | null;
  stateprov: string | null;
  country: string | null;
  dateStart: string;
  dateEnd: string;
};

export type RawFrcMatch = {
  matchNumber: number;
  startTime: string | null;
  actualStartTime: string | null;
  scoreRedFinal: number | null;
  scoreBlueFinal: number | null;
  teams: { teamNumber: number | null; station: string; surrogate?: boolean | null }[];
};

export type RawFrcScores = { matchNumber: number; alliances: ({ alliance: string } & Record<string, unknown>)[] };

export type RawFrcRanking = {
  rank: number;
  teamNumber: number;
  sortOrder1: number;
  sortOrder2: number;
  sortOrder3: number;
  sortOrder4: number;
  sortOrder5: number;
  sortOrder6: number;
  wins: number;
  losses: number;
  ties: number;
  dq: number;
  matchesPlayed: number;
};

export type RawFrcAlliance = {
  number: number;
  name: string | null;
  captain: number | null;
  round1: number | null;
  round2: number | null;
  round3: number | null;
  backup: number | null;
  backupReplaced: number | null;
};

export type RawFrcAward = { name: string; series: number | null; teamNumber: number | null; person: string | null };

export type RawFrcTeam = {
  teamNumber: number;
  nameShort: string | null;
  nameFull: string | null;
  schoolName: string | null;
  city: string | null;
  stateProv: string | null;
  country: string | null;
  website: string | null;
  rookieYear: number | null;
};

const teamKey = (n: number) => `frc${n}`;

/** Bracket matches before the finals, with eight alliances. FIRST counts on from them: the first final is match 14. */
const BRACKET = 13;

type Slot = Pick<TbaMatchFull, "comp_level" | "set_number" | "match_number">;

function slotOf(level: "qual" | "playoff", n: number): Slot {
  if (level === "qual") return { comp_level: "qm", set_number: 1, match_number: n };
  if (n <= BRACKET) return { comp_level: "sf", set_number: n, match_number: 1 };
  return { comp_level: "f", set_number: 1, match_number: n - BRACKET };
}

/** A schedule with results. Playoffs must be a bracket of eight alliances (2023 on). */
export function frcMatches(eventKey: string, level: "qual" | "playoff", list: RawFrcMatch[], scores: RawFrcScores[], timeZone: string | null): TbaMatchFull[] {
  const unix = (local: string | null) => {
    const utc = toUtc(local, timeZone);
    return utc ? Math.floor(Date.parse(utc) / 1000) : null;
  };
  const byNumber = new Map(scores.map((s) => [s.matchNumber, s]));
  return list.flatMap((m): TbaMatchFull[] => {
    const slot = slotOf(level, m.matchNumber);
    const side = (color: "Red" | "Blue") => m.teams.filter((t) => t.teamNumber && t.station.startsWith(color)).sort((a, b) => a.station.localeCompare(b.station));
    const [red, blue] = [side("Red"), side("Blue")];
    if (!red.length || !blue.length) return []; // a bracket match whose teams aren't known yet
    const played = m.scoreRedFinal !== null && m.scoreBlueFinal !== null;
    // Listed even when two finals were enough.
    if (!played && slot.comp_level === "f" && slot.match_number > 2) return [];
    const alliance = (teams: RawFrcMatch["teams"], score: number | null) => ({
      score: played ? score! : -1,
      team_keys: teams.map((t) => teamKey(t.teamNumber!)),
      surrogate_team_keys: teams.filter((t) => t.surrogate).map((t) => teamKey(t.teamNumber!)),
    });
    const breakdown = (color: string) => {
      const found = byNumber.get(m.matchNumber)?.alliances.find((a) => a.alliance === color);
      return found && Object.fromEntries(Object.entries(found).filter(([k]) => k !== "alliance"));
    };
    const [redParts, blueParts] = [breakdown("Red"), breakdown("Blue")];
    const id = slot.comp_level === "qm" ? `qm${slot.match_number}` : `${slot.comp_level}${slot.set_number}m${slot.match_number}`;
    return [
      {
        ...slot,
        key: `${eventKey}_${id}`,
        event_key: eventKey,
        alliances: { red: alliance(red, m.scoreRedFinal), blue: alliance(blue, m.scoreBlueFinal) },
        winning_alliance: !played || m.scoreRedFinal === m.scoreBlueFinal ? "" : m.scoreRedFinal! > m.scoreBlueFinal! ? "red" : "blue",
        time: unix(m.startTime),
        actual_time: played ? unix(m.actualStartTime) : null,
        predicted_time: null,
        score_breakdown: played && redParts && blueParts ? { red: redParts, blue: blueParts } : null,
        videos: [],
      },
    ];
  });
}

/** Whether FIRST's result can stand for the same match on TBA. */
const sameMatch = (a: TbaMatchFull, b: TbaMatchFull) =>
  (["red", "blue"] as const).every((c) => [...a.alliances[c].team_keys].sort().join() === [...b.alliances[c].team_keys].sort().join());

/**
 * FIRST's matches, with what only TBA has: videos, expected times and playoff winners decided by a
 * tiebreaker. Matches only TBA lists are kept, as are bracket matches that were replayed, since FIRST
 * shows a replay in place of the match.
 */
export function joinMatches(first: TbaMatchFull[], tba: TbaMatchFull[]): TbaMatchFull[] {
  const byKey = new Map(tba.map((m) => [m.key, m]));
  const replayed = new Set(tba.filter((m) => m.comp_level === "sf" && m.match_number > 1).map((m) => m.set_number));
  const mine = first.filter((m) => !(m.comp_level === "sf" && replayed.has(m.set_number)));
  const keys = new Set(mine.map((m) => m.key));
  return [
    ...mine.map((m) => {
      const t = byKey.get(m.key);
      if (!t) return m;
      const extra = { videos: t.videos ?? [], predicted_time: t.predicted_time };
      // FIRST hasn't posted it yet.
      if (m.alliances.red.score < 0 && t.alliances.red.score >= 0) return { ...m, ...t };
      if (!sameMatch(m, t)) return { ...m, ...extra };
      const [a, b] = [m.score_breakdown, t.score_breakdown];
      return {
        ...m,
        ...extra,
        actual_time: m.actual_time ?? t.actual_time,
        winning_alliance: m.winning_alliance || t.winning_alliance,
        // TBA adds a few fields of its own in some seasons.
        score_breakdown: a && b ? { red: { ...b.red, ...a.red }, blue: { ...b.blue, ...a.blue } } : (a ?? b),
      };
    }),
    ...tba.filter((m) => !keys.has(m.key)),
  ];
}

export function frcRankings(list: RawFrcRanking[]): TbaRankings | null {
  if (!list.length) return null;
  return {
    sort_order_info: [{ name: "Ranking Score", precision: 2 }],
    rankings: [...list]
      .sort((a, b) => a.rank - b.rank)
      .map((r) => ({
        rank: r.rank,
        team_key: teamKey(r.teamNumber),
        matches_played: r.matchesPlayed,
        record: { wins: r.wins, losses: r.losses, ties: r.ties },
        sort_orders: [r.sortOrder1, r.sortOrder2, r.sortOrder3, r.sortOrder4, r.sortOrder5, r.sortOrder6],
        dq: r.dq,
      })),
  };
}

export function frcAlliances(list: RawFrcAlliance[]): TbaAlliance[] {
  return [...list]
    .sort((a, b) => a.number - b.number)
    .map((a) => ({
      name: a.name,
      picks: [a.captain, a.round1, a.round2, a.round3].filter((n): n is number => Boolean(n)).map(teamKey),
      backup: a.backup ? { in: teamKey(a.backup), out: a.backupReplaced ? teamKey(a.backupReplaced) : "" } : null,
      declines: [],
    }))
    .filter((a) => a.picks.length);
}

/**
 * TBA's number for a kind of award, which decides the order and whose names may be shown (see
 * event/frc.ts). An award we don't know gets a high number, which never shows a name.
 */
export function awardType(name: string): number {
  const alliance = allianceAward(name);
  if (alliance) return alliance === "winner" ? 1 : 2;
  const found = AWARD_TYPES.find(([pattern]) => pattern.test(name));
  return found ? found[1] : 99;
}

const AWARD_TYPES: [RegExp, number][] = [
  // Students first, so that nothing below can claim one of their awards.
  [/leadership award|dean.?s list/i, 4],
  [/(impact|chairman.?s) award finalist/i, 69],
  [/(impact|chairman.?s) award/i, 0],
  [/^woodie flowers/i, 3],
  [/^volunteer of the year/i, 5],
  [/founder.?s award/i, 6],
  [/engineering inspiration/i, 9],
  [/rookie all.?star/i, 10],
  [/gracious professionalism/i, 11],
  [/judges/i, 13],
  [/highest rookie seed/i, 14],
  [/rookie inspiration/i, 15],
  [/industrial design/i, 16],
  [/^quality/i, 17],
  [/creativity/i, 20],
  [/excellence in engineering/i, 21],
  [/imagery/i, 27],
  [/innovation in control/i, 29],
  [/team spirit/i, 30],
  [/wildcard/i, 68],
  [/autonomous/i, 71],
  [/sustainability/i, 82],
  [/rising all.?star/i, 83],
];

/** FIRST lists each winner on its own. */
export function frcAwards(list: RawFrcAward[]): TbaAward[] {
  const byName = new Map<string, TbaAward>();
  for (const a of [...list].sort((x, y) => (x.series ?? 0) - (y.series ?? 0))) {
    const award = byName.get(a.name) ?? { name: a.name, award_type: awardType(a.name), recipient_list: [] };
    award.recipient_list.push({ team_key: a.teamNumber ? teamKey(a.teamNumber) : null, awardee: a.person });
    byName.set(a.name, award);
  }
  return [...byName.values()];
}

export function frcTeamInfo(t: RawFrcTeam): TbaTeam {
  return {
    key: teamKey(t.teamNumber),
    team_number: t.teamNumber,
    nickname: t.nameShort?.trim() || `Team ${t.teamNumber}`,
    name: t.nameFull ?? "",
    school_name: t.schoolName?.trim() || null,
    city: t.city,
    state_prov: t.stateProv,
    country: t.country,
    website: t.website?.trim() || null,
    rookie_year: t.rookieYear,
  };
}

/** A team's details from FIRST, with anything it left empty from TBA. */
export function joinTeam(first: TbaTeam | null, tba: TbaTeam | null): TbaTeam | null {
  if (!first || !tba) return first ?? tba;
  const filled = Object.fromEntries(Object.entries(first).filter(([, v]) => v !== null && v !== ""));
  return { ...tba, ...filled };
}
