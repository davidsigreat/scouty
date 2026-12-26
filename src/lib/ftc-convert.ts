/**
 * Turns answers of FIRST's FTC Events API into the shapes the rest of the app uses. No server-only,
 * so it can be tested.
 */

export type FtcLocation = { venue?: string | null; city: string | null; state: string | null; country: string | null };

export type FtcEventSummary = {
  season: number;
  code: string;
  name: string;
  type: string;
  start: string;
  end: string;
  city: string | null;
  state: string | null;
  country: string | null;
  regionCode: string | null;
  remote: boolean;
};

export type RawFtcEvent = {
  code: string;
  name: string | null;
  type: string;
  typeName: string | null;
  regionCode: string | null;
  remote: boolean;
  venue: string | null;
  city: string | null;
  stateprov: string | null;
  country: string | null;
  liveStreamUrl: string | null;
  timezone: string | null;
  dateStart: string;
  dateEnd: string;
};

export type RawFtcTeam = {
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

export type RawHybrid = {
  tournamentLevel: string;
  series: number;
  matchNumber: number;
  description?: string | null;
  startTime: string | null;
  actualStartTime: string | null;
  postResultTime: string | null;
  scoreRedFinal: number | null;
  scoreRedFoul: number | null;
  scoreRedAuto: number | null;
  scoreBlueFinal: number | null;
  scoreBlueFoul: number | null;
  scoreBlueAuto: number | null;
  /** `station` is "Red1", or just "1" at a remote event. */
  teams: { teamNumber: number; station: string; surrogate: boolean; noShow: boolean; dq: boolean | null }[] | null;
};

export type RawSide = { alliance?: string } & Record<string, unknown>;
export type RawScores = { matchLevel: string; matchSeries?: number; matchNumber: number; alliances?: RawSide[] };
export type RawRanking = { rank: number; teamNumber: number; wins: number; losses: number; ties: number; matchesPlayed: number };
export type RawAward = { awardId: number; name: string; series: number; teamNumber: number | null; person: string | null; eventCode?: string };
type RawPick = { teamNumber: number } | null;
export type RawAlliance = { number: number; name: string | null; captain: RawPick; round1: RawPick; round2: RawPick; round3: RawPick; backup: RawPick };

const text = (s: string | null | undefined): string | null => s?.replace(/\s+/g, " ").trim() || null;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** FIRST's event lists for FRC and FTC name this place differently; the site uses one name. */
const country = (s: string | null) => (text(s) === "Chinese Taipei" ? "Taiwan" : text(s));

/** "League Meet" -> "LeagueMeet". Until 2025-26, everything that didn't advance teams was a scrimmage. */
export function eventType(typeName: string | null, season: number): string {
  if (typeName === "Non-Advancement") return season >= 2026 ? "NonAdvancement" : "Scrimmage";
  if (typeName === "Off-Season") return "OffSeason";
  return (typeName ?? "Other").replace(/[^A-Za-z]/g, "");
}

export function toEvent(e: RawFtcEvent, season: number): FtcEventSummary {
  return {
    season,
    code: e.code,
    name: text(e.name) ?? e.code,
    type: eventType(e.typeName, season),
    start: e.dateStart.slice(0, 10),
    end: e.dateEnd.slice(0, 10),
    city: text(e.city),
    state: text(e.stateprov),
    country: country(e.country),
    regionCode: text(e.regionCode),
    remote: e.remote,
  };
}

export type FtcTeamInfo = { number: number; name: string; schoolName: string | null; rookieYear: number | null; website: string | null; location: FtcLocation };

/** "www.example.org" -> "https://www.example.org". Null for anything that isn't a web address. */
export function webAddress(url: string | null): string | null {
  const s = text(url);
  if (!s) return null;
  const full = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  return URL.canParse(full) && new URL(full).hostname.includes(".") ? full : null;
}

export function toTeam(t: RawFtcTeam): FtcTeamInfo {
  return {
    number: t.teamNumber,
    name: text(t.nameShort) ?? text(t.nameFull) ?? `Team ${t.teamNumber}`,
    schoolName: text(t.schoolName) ?? text(t.nameFull),
    rookieYear: t.rookieYear || null,
    website: webAddress(t.website),
    location: { city: text(t.city), state: text(t.stateProv), country: country(t.country) },
  };
}

/** How far a time zone is ahead of UTC at an instant, in ms. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(instant);
  const at = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(at("year"), at("month") - 1, at("day"), at("hour"), at("minute"), at("second")) - Math.floor(instant / 1000) * 1000;
}

/** FIRST gives times on the venue's clock without saying so: "2026-12-13T10:54:00" in Chicago -> "2026-12-13T16:54:00.000Z". */
export function toUtc(local: string | null, timeZone: string | null): string | null {
  if (!local || local.startsWith("0001")) return null; // FIRST's way of writing "no time"
  const clock = Date.parse(`${local}Z`);
  if (Number.isNaN(clock)) return null;
  try {
    const zone = timeZone || "UTC";
    // The offset depends on the instant, so take it from a first guess, then once more in case the clocks changed in between.
    const guess = clock - offsetAt(clock, zone);
    return new Date(clock - offsetAt(guess, zone)).toISOString();
  } catch {
    return null; // a time zone we don't know: better no time than a wrong one
  }
}

export type FtcSideScore = { total: number; clean: number; auto: number; teleop: number | null; bonus: boolean[] };
export type FtcLevel = "Quals" | "Semis" | "Finals" | "DoubleElim";
export type FtcMatch = {
  /** The number in the match's address. FTCScout's numbering, which existing links use. */
  id: number;
  level: FtcLevel;
  series: number;
  matchNum: number;
  label: string;
  scheduled: string | null;
  actual: string | null;
  red: number[];
  blue: number[];
  surrogates: number[];
  /** Teams that get nothing for this match: disqualified, or not there. */
  out: number[];
  scores: { red: FtcSideScore; blue: FtcSideScore } | null;
};

const LEVELS: Record<string, FtcLevel> = { QUALIFICATION: "Quals", SEMIFINAL: "Semis", FINAL: "Finals", PLAYOFF: "DoubleElim" };

export function matchId(level: FtcLevel, series: number, matchNum: number): number {
  if (level === "Quals") return matchNum;
  return (level === "Semis" ? 10_000 : 20_000) + (level === "Finals" ? 0 : series * 1000) + matchNum;
}

/** The reverse of matchId. An id from 20,000 to 20,999 is a final, and later ones are double elimination. */
export function matchOfId(id: number): { level: FtcLevel; series: number; matchNum: number } {
  if (id < 10_000) return { level: "Quals", series: 0, matchNum: id };
  const [series, matchNum] = [Math.floor((id % 10_000) / 1000), id % 1000];
  if (id < 20_000) return { level: "Semis", series, matchNum };
  if (id < 21_000) return { level: "Finals", series: 0, matchNum };
  return { level: "DoubleElim", series: Math.floor((id - 20_000) / 1000), matchNum };
}

export function matchLabel(level: FtcLevel, series: number, matchNum: number): string {
  if (level === "Quals") return `Q-${matchNum}`;
  if (level === "Finals") return `F-${matchNum}`;
  if (level === "Semis") return `SF${series}-${matchNum}`;
  return `M-${series}${matchNum > 1 ? `.${matchNum}` : ""}`;
}

/** The season's bonus ranking points, as fields of an alliance's score: "movementRP", ... None before 2025. */
export const bonusFields = (side: RawSide | undefined): string[] => Object.keys(side ?? {}).filter((k) => /RP$/.test(k) && typeof side![k] === "boolean");

/** Teleop points without the endgame, which has gone by a few names. */
const teleopOf = (s: RawSide | undefined) => num(s?.teleopPoints) ?? num(s?.dcPoints) ?? num(s?.driverControlledPoints);

export const levelOf = (raw: string): FtcLevel | undefined => LEVELS[raw.toUpperCase()];

/** 2020-21 and 2021-22: penalties came off a team's own score, and teams were ranked by the points they ended up with. */
const ownPenalties = (season: number) => season === 2020 || season === 2021;

/** A match's place in a list of scores. */
const scoreKey = (level: string, series: number | undefined, matchNumber: number) => `${levelOf(level)}|${series ?? 0}|${matchNumber}`;

/** Matches in the order they're played. `scores` adds teleop points and bonus ranking points. */
export function toMatches(season: number, rows: RawHybrid[], scores: RawScores[], timeZone: string | null): { matches: FtcMatch[]; bonus: string[] } {
  const sides = new Map(scores.map((s) => [scoreKey(s.matchLevel, s.matchSeries, s.matchNumber), s.alliances ?? []]));
  const bonus = bonusFields(scores.find((s) => s.alliances?.length)?.alliances?.[0]);
  // With only two alliances there's no bracket, just a final.
  const playoffs = rows.filter((m) => levelOf(m.tournamentLevel) === "DoubleElim");
  const onlyFinals = playoffs.length > 0 && playoffs.every((m) => /^finals? \d/i.test(m.description ?? ""));
  const matches = rows.flatMap((m): FtcMatch[] => {
    const listed = levelOf(m.tournamentLevel);
    const level = onlyFinals && listed === "DoubleElim" ? "Finals" : listed;
    if (!level) return [];
    const teams = [...(m.teams ?? [])].sort((a, b) => a.station.localeCompare(b.station));
    const on = (color: string) => teams.filter((t) => t.station.startsWith(color)).map((t) => t.teamNumber);
    const detail = sides.get(scoreKey(m.tournamentLevel, m.series, m.matchNumber)) ?? [];
    const side = (color: "Red" | "Blue", total: number, auto: number | null, ownFouls: number | null, theirFouls: number | null): FtcSideScore => {
      const raw = detail.find((s) => s.alliance === color);
      // Fouls are listed with the alliance that committed them. Their points go to the other one,
      // except in 2020 and 2021, when they came off its own score.
      let clean = ownPenalties(season) ? total + (ownFouls ?? 0) : total - (theirFouls ?? 0);
      // Those scores stop at 0, so a penalty can be more than what it took off.
      if (ownPenalties(season) && total === 0 && raw) clean = (auto ?? 0) + (teleopOf(raw) ?? 0) + (num(raw.endgamePoints) ?? 0);
      return { total, clean, auto: auto ?? 0, teleop: teleopOf(raw), bonus: raw ? bonus.map((f) => raw[f] === true) : [] };
    };
    const played = m.scoreRedFinal !== null && m.scoreBlueFinal !== null;
    return [
      {
        id: matchId(level, m.series, m.matchNumber),
        level,
        series: m.series,
        matchNum: m.matchNumber,
        label: matchLabel(level, m.series, m.matchNumber),
        scheduled: toUtc(m.startTime, timeZone),
        actual: toUtc(m.actualStartTime, timeZone),
        red: on("Red"),
        blue: on("Blue"),
        surrogates: teams.filter((t) => t.surrogate).map((t) => t.teamNumber),
        out: teams.filter((t) => t.dq || t.noShow).map((t) => t.teamNumber),
        scores: played
          ? { red: side("Red", m.scoreRedFinal!, m.scoreRedAuto, m.scoreRedFoul, m.scoreBlueFoul), blue: side("Blue", m.scoreBlueFinal!, m.scoreBlueAuto, m.scoreBlueFoul, m.scoreRedFoul) }
          : null,
      },
    ];
  });
  return { matches: matches.sort((a, b) => a.id - b.id), bonus };
}

export type FtcStanding = { team: number; rank: number; rp: number; avg: number; wins: number; losses: number; ties: number; played: number };

/** Ranking points for a win and a tie. */
const RESULT_POINTS = (season: number): [win: number, tie: number] => (season >= 2025 ? [3, 1] : [2, 1]);

/**
 * An event's standings from its own qualification matches. FIRST's rankings are used for the order,
 * and for wins, which referees can change, but not at league events: there they cover the whole league.
 */
export function standings(season: number, matches: FtcMatch[], official: RawRanking[]): FtcStanding[] {
  const teams = new Map<number, FtcStanding & { points: number; auto: number }>();
  const [win, tie] = RESULT_POINTS(season);
  for (const m of matches) {
    if (m.level !== "Quals" || !m.scores) continue;
    for (const color of ["red", "blue"] as const) {
      const own = m.scores[color];
      const other = m.scores[color === "red" ? "blue" : "red"];
      for (const team of m[color]) {
        if (m.surrogates.includes(team)) continue;
        const t = teams.get(team) ?? { team, rank: 0, rp: 0, avg: 0, wins: 0, losses: 0, ties: 0, played: 0, points: 0, auto: 0 };
        teams.set(team, t);
        t.played++;
        t.avg += own.clean;
        t.auto += own.auto;
        const out = m.out.includes(team);
        if (out || own.total < other.total) t.losses++;
        else if (own.total > other.total) t.wins++;
        else t.ties++;
        if (out) continue;
        t.points += ownPenalties(season) ? own.total : (own.total > other.total ? win : own.total === other.total ? tie : 0) + own.bonus.filter(Boolean).length;
      }
    }
  }
  // Ties go to the better auto in 2022 to 2024, and to the better score in other seasons.
  const byAuto = season >= 2022 && season <= 2024;
  const list = [...teams.values()]
    .map(({ points, auto, ...t }) => ({ auto: auto / t.played, row: { ...t, avg: t.avg / t.played, rp: ownPenalties(season) ? points : points / t.played } }))
    .sort((a, b) => b.row.rp - a.row.rp || (byAuto ? b.auto - a.auto : 0) || b.row.avg - a.row.avg || a.row.team - b.row.team)
    .map(({ row }, i) => ({ ...row, rank: i + 1 }));
  const known = new Map(official.map((r) => [r.teamNumber, r]));
  const wholeLeague = official.some((r) => r.matchesPlayed > (teams.get(r.teamNumber)?.played ?? 0) + 1);
  // During an event they can be a match behind the scores.
  const upToDate = list.every((t) => (known.get(t.team)?.matchesPlayed ?? 0) >= t.played);
  if (!wholeLeague && upToDate) {
    return list
      .map((t) => {
        const { rank, wins, losses, ties } = known.get(t.team)!;
        return { ...t, rank, wins, losses, ties };
      })
      .sort((a, b) => a.rank - b.rank);
  }
  return list;
}

/** At a remote event each team played alone: "Blue" and "Red" mean nothing, and its points add up. */
export function remoteStandings(rows: RawHybrid[]): FtcStanding[] {
  const teams = new Map<number, { rp: number; clean: number; played: number }>();
  for (const m of rows) {
    const team = m.teams?.[0]?.teamNumber;
    // Matches a team didn't play are listed too, with nothing but zeros.
    const blank = ![m.scoreRedFinal, m.scoreBlueFinal, m.scoreRedAuto, m.scoreBlueAuto, m.scoreRedFoul, m.scoreBlueFoul].some(Boolean);
    if (!team || !m.postResultTime || blank) continue;
    const t = teams.get(team) ?? { rp: 0, clean: 0, played: 0 };
    teams.set(team, t);
    const points = Math.max(m.scoreRedFinal ?? 0, m.scoreBlueFinal ?? 0);
    t.rp += points;
    t.clean += points + Math.max(m.scoreRedFoul ?? 0, m.scoreBlueFoul ?? 0);
    t.played++;
  }
  return [...teams]
    .map(([team, t]) => ({ team, rank: 0, rp: t.rp, avg: t.clean / t.played, wins: 0, losses: 0, ties: 0, played: t.played }))
    .sort((a, b) => b.rp - a.rp || b.avg - a.avg)
    .map((t, i) => ({ ...t, rank: i + 1 }));
}

const AWARDS: Record<number, string> = {
  1: "JudgesChoice", 2: "Compass", 3: "Promote", 4: "Control", 5: "Motivate", 6: "Design", 7: "Innovate", 8: "Connect", 9: "Think",
  11: "Inspire", 12: "Finalist", 13: "Winner", 14: "TopRanked", 22: "DivisionFinalist", 23: "DivisionWinner", 24: "ConferenceFinalist", 25: "Reach", 26: "Sustain",
};

export type FtcAward = { type: string; placement: number; teamNumber: number; person: string | null };

/** Awards given to a team. FIRST lists every award of the event, with no team until it's given out. */
export function toAwards(list: RawAward[]): FtcAward[] {
  return list.flatMap((a): FtcAward[] => {
    if (!a.teamNumber) return [];
    const student = /semi/i.test(a.name) ? "SemiFinalist" : /finalist/i.test(a.name) ? "Finalist" : "Winner";
    const type = a.awardId === 10 ? `DeansList${student}` : AWARDS[a.awardId];
    if (!type) return [];
    // Only the Compass Award's name may be kept: it goes to a mentor, others to students.
    return [{ type, placement: a.series, teamNumber: a.teamNumber, person: type === "Compass" ? text(a.person) : null }];
  });
}

/** Captain first, then picks in order. */
export const allianceTeams = (a: RawAlliance): number[] => [a.captain, a.round1, a.round2, a.round3].flatMap((t) => (t?.teamNumber ? [t.teamNumber] : []));

/** ".team-7 { background-image: url("/ftc/2026/avatars/composed/7_050f…") }" -> [7, "/ftc/2026/avatars/composed/7_050f…"] */
export function logoFiles(css: string): [team: number, path: string][] {
  return [...css.matchAll(/\.team-(\d+)\s*\{[^}]*url\("(\/[\w/-]*\/composed\/[\w-]+)"\)/g)].map((m) => [Number(m[1]), m[2]]);
}
