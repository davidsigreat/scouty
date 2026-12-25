import "server-only";
import { cacheLife } from "next/cache";
import { frcTitle, ftcTitle } from "@/lib/event/match";
import { frcEventKind } from "@/lib/events/kind";
import { seasonLife } from "@/lib/ftc-life";
import { gql } from "@/lib/ftcscout";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonTypeSuffix } from "@/lib/seasons";
import { sbSurest } from "@/lib/statbotics";
import { hasTbaKey, MissingTbaKeyError, tbaEvents, tbaInsights } from "@/lib/tba";
import { teamIdFromKey } from "@/lib/team-id";
import { bestCombined, biggestUpsets, parseSlug, percent, ranked, TOP, type Entry, type Odds, type RecordRow, type Scored, type Side } from "./build";

type Program = "frc" | "ftc";

export type SeasonRecords = { highest: RecordRow[]; combined: RecordRow[]; losing: RecordRow[] };

/** The first season with records in every list. */
const FRC_FIRST = 2002;

/** Seasons to choose from, newest first. FRC played no matches in 2021. */
export async function recordSeasons(program: Program): Promise<number[]> {
  const now = (await currentSeasons())[program];
  const first = program === "frc" ? FRC_FIRST : FTC_FIRST_SEASON;
  return Array.from({ length: now - first + 1 }, (_, i) => now - i).filter((s) => program === "ftc" || s !== 2021);
}

export async function loadRecords(program: Program, season: number): Promise<SeasonRecords> {
  const past = season < (await currentSeasons())[program];
  if (program === "ftc") return ftcRecords(season, past);
  if (!hasTbaKey()) throw new MissingTbaKeyError();
  return frcRecords(season, past);
}

/* ---------- FRC ---------- */

type FrcMatch = Pick<Entry, "match" | "href" | "event" | "eventHref">;

/** "2026hiho_qm6" -> its name and links. Null if it wasn't at an official event. */
async function frcMatches(season: number): Promise<(key: string) => FrcMatch | null> {
  const events = new Map((await tbaEvents(season)).map((e) => [e.key, e]));
  return (key) => {
    const [eventKey, slug = ""] = key.split("_");
    const ev = events.get(eventKey);
    const m = parseSlug(slug);
    if (!ev || !m || ["OS", "PS"].includes(frcEventKind(ev.event_type).code)) return null;
    const eventHref = `/frc/event/${eventKey}`;
    return { match: frcTitle(m, season), href: `${eventHref}/matches/${slug}`, event: ev.name, eventHref };
  };
}

/** The Blue Alliance keeps these lists itself. */
async function frcRecords(season: number, past: boolean): Promise<SeasonRecords> {
  "use cache: remote";
  if (past) cacheLife(seasonLife(true));
  else cacheLife("hours");
  const [insights, find] = await Promise.all([tbaInsights(season), frcMatches(season)]);
  const list = (name: string) =>
    ranked(
      (insights.find((i) => i.name === name)?.data.rankings ?? []).flatMap((r) =>
        (r.contexts ?? []).flatMap((c): Entry[] => {
          const m = find(c.match_key ?? "");
          return m ? [{ n: r.value, teams: (c.alliance ?? []).map(teamIdFromKey), against: [], score: null, ...m }] : [];
        }),
      ),
    );
  return { highest: list("highest_match_clean_score"), combined: list("highest_match_clean_combined_score"), losing: list("highest_losing_score") };
}

/** The least likely wins of an FRC season by Statbotics' predictions. Refreshed once a day, because it reads a lot of matches. */
export async function frcUpsets(season: number, past: boolean): Promise<RecordRow[]> {
  "use cache: remote";
  if (past) cacheLife(seasonLife(true));
  else cacheLife("days");
  const find = await frcMatches(season);
  const [blue, red]: Odds[][] = [[], []];
  let upsets: Entry[] = [];
  // An upset is a rare one of the most one-sided matches. The first page of them usually has enough.
  for (let page = 0; page < 2 && upsets.length < TOP; page++) {
    const more = await Promise.all([sbSurest(season, "blue", page), sbSurest(season, "red", page)]);
    blue.push(...more[0]);
    red.push(...more[1]);
    upsets = biggestUpsets(blue, red).flatMap((u): Entry[] => {
      const m = find(u.key);
      return m ? [{ n: u.chance, teams: u.winner, against: u.loser, score: u.score, ...m }] : [];
    });
  }
  return ranked(upsets, percent);
}

/* ---------- FTC ---------- */

/** FTCScout gives 50 at a time. */
const PAGE = 50;
const PAGES = 5;

type RawSide = { totalPoints: number; totalPointsNp: number };
type RawRecord = {
  data: {
    alliance: "Red" | "Blue" | "Solo";
    match: {
      id: number;
      eventCode: string;
      tournamentLevel: string;
      series: number;
      matchNum: number;
      event: { name: string };
      teams: { teamNumber: number; alliance: "Red" | "Blue" | "Solo"; station: string }[];
      scores: { red?: RawSide; blue?: RawSide } | null;
    };
  };
};

/** FTCScout sorts every official match of the season, so one request gets the best of each list. */
async function ftcRecords(season: number, past: boolean): Promise<SeasonRecords> {
  "use cache: remote";
  if (past) cacheLife(seasonLife(true));
  else cacheLife("hours");
  const fields = `data { data { alliance match {
    id eventCode tournamentLevel series matchNum event { name } teams { teamNumber alliance station }
    scores { ... on MatchScores${season}${ftcSeasonTypeSuffix(season)} { red { totalPoints totalPointsNp } blue { totalPoints totalPointsNp } } }
  } } }`;
  const which = "season: $s, type: Official, remote: Trad, sortDir: Desc";
  const pages = Array.from({ length: PAGES }, (_, i) => `p${i}: matchRecords(${which}, sortBy: "totalPointsNpThis", skip: ${i * PAGE}, take: ${PAGE}) { ${fields} }`);
  const lost = `filter: { cond: { lhs: { var: "totalPointsThis" }, op: Lt, rhs: { var: "totalPointsOpp" } } }`;
  const data = await gql<Record<string, { data: RawRecord[] }>>(
    `query($s: Int!) { ${pages.join("\n")} losing: matchRecords(${which}, sortBy: "totalPointsThis", skip: 0, take: ${PAGE}, ${lost}) { ${fields} } }`,
    { s: season },
    [20_000],
  );

  const about = new Map<string, FrcMatch>();
  const read = (records: RawRecord[]) =>
    records.flatMap(({ data: { alliance, match: m } }): Scored[] => {
      const { red, blue } = m.scores ?? {};
      if (!red || !blue || alliance === "Solo") return [];
      const side = (color: "Red" | "Blue", s: RawSide): Side => ({
        teams: m.teams.filter((t) => t.alliance === color).sort((a, b) => a.station.localeCompare(b.station)).map((t) => t.teamNumber),
        clean: s.totalPointsNp,
        total: s.totalPoints,
      });
      const [r, b] = [side("Red", red), side("Blue", blue)];
      const id = `${m.eventCode}/${m.id}`;
      const eventHref = `/ftc/event/${season}/${m.eventCode}`;
      about.set(id, { match: ftcTitle(m), href: `${eventHref}/matches/${m.id}`, event: m.event.name, eventHref });
      return [alliance === "Red" ? { id, own: r, other: b } : { id, own: b, other: r }];
    });
  const entry = (s: Scored, n: number): Entry => ({ n, teams: s.own.teams, against: s.other.teams, score: [s.own.total, s.other.total], ...about.get(s.id)! });

  const raw = pages.flatMap((_, i) => data[`p${i}`].data);
  const top = read(raw);
  return {
    highest: ranked(top.map((s) => entry(s, s.own.clean))),
    combined: ranked(bestCombined(top, raw.length < PAGE * PAGES).map((s) => entry(s, s.sum))),
    losing: ranked(read(data.losing.data).map((s) => entry(s, s.own.total))),
  };
}
