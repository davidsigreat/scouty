import "server-only";
import { createHash } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { frcParts, type ScoreParts } from "./event/score-parts";
import { firstClient } from "./first-api";
import {
  frcAlliances,
  frcAwards,
  frcMatches,
  frcRankings,
  frcTeamInfo,
  joinMatches,
  joinTeam,
  type RawFrcAlliance,
  type RawFrcAward,
  type RawFrcEvent,
  type RawFrcMatch,
  type RawFrcRanking,
  type RawFrcScores,
  type RawFrcTeam,
} from "./frc-convert";
import { eventLife, isSettled } from "./ftc-life";
import { frcSeasonFor } from "./seasons";
import {
  hasTbaKey,
  MissingTbaKeyError,
  tbaEvent,
  tbaEventAlliances,
  tbaEventAwards,
  tbaEventMatchesFull,
  tbaEventOprs,
  tbaEventRankings,
  tbaEventTeams,
  tbaTeamAvatar,
  tbaTeamUncached,
  withBonus,
  type TbaAlliance,
  type TbaAward,
  type TbaEvent,
  type TbaEventMatches,
  type TbaMatchFull,
  type TbaOprs,
  type TbaRankings,
  type TbaTeam,
} from "./tba";

/**
 * FRC events, matches and teams from FIRST's own FRC Events API (https://frc-api-docs.firstinspires.org),
 * with The Blue Alliance for what FIRST doesn't have: OPR, videos, expected match times, second robots,
 * offseason events and seasons before FRC_FIRST_FROM. TBA also stands in when FIRST doesn't answer or
 * no key is set. Never sent to the browser: FIRST blocks keys that are made public.
 */
const hasFrcKey = () => Boolean(process.env.FRC_API_USERNAME && process.env.FRC_API_KEY);

const ask = firstClient("FIRST FRC", "https://frc-api.firstinspires.org/v3.0", () => `${process.env.FRC_API_USERNAME}:${process.env.FRC_API_KEY}`);

const list = async <T>(key: string, path: string): Promise<T[]> => (await ask<Record<string, T[] | null>>(path))?.[key] ?? [];

/** From this season playoffs are a bracket that FIRST and TBA number alike. Older results are final and the same on both. */
const FRC_FIRST_FROM = 2023;

/** Regionals, districts, championships and their divisions. FIRST doesn't run offseason events. */
const isOfficial = (e: TbaEvent) => e.event_type >= 0 && e.event_type <= 6;
/** The finals of a championship, for which FIRST lists the teams of every division. */
const isFinals = (e: TbaEvent) => e.event_type === 4;
const isChampionship = (e: TbaEvent) => e.event_type === 3 || isFinals(e);

/* ---------- events ---------- */

export type FrcEventHead = {
  event: TbaEvent;
  /** FIRST's code for the event, or null to use TBA. */
  code: string | null;
  /** Its playoffs are a bracket of eight alliances. */
  eight: boolean;
  scored: boolean;
  /** Changes when the schedule, scores or awards do. Empty once the event is long over. */
  stamp: string;
};

const schedule = (year: number, code: string, level: "qual" | "playoff") => list<RawFrcMatch>("Schedule", `/${year}/schedule/${code}/${level}/hybrid`);
const awardsOf = (year: number, code: string) => list<RawFrcAward>("Awards", `/${year}/awards/event/${code}`);

const stampOf = (data: unknown) => createHash("sha1").update(JSON.stringify(data)).digest("base64url").slice(0, 12);

/**
 * What an event is, and whether it changed. This small copy is refreshed often while an event is on;
 * the event itself is only worked out and saved again when `stamp` is new.
 */
async function savedHead(key: string): Promise<FrcEventHead | null> {
  "use cache: remote";
  cacheTag(`frc-event:${key}`);
  const tba = await tbaEvent(key);
  if (!tba) {
    cacheLife("hours");
    return null;
  }
  const { year } = tba;
  const wanted = hasFrcKey() && year >= FRC_FIRST_FROM && isOfficial(tba) ? (tba.first_event_code ?? tba.event_code) : null;
  const now = Date.now();
  const settled = isSettled(tba.end_date, now);

  if (wanted) {
    try {
      const [raw] = await list<RawFrcEvent>("Events", `/${year}/events?eventCode=${encodeURIComponent(wanted)}`);
      if (raw) {
        // At the championship, FIRST's names are long ones and its dates are the whole week's.
        const event: TbaEvent = {
          ...tba,
          name: (!isChampionship(tba) && raw.name) || tba.name,
          location_name: raw.venue || tba.location_name,
          city: raw.city || tba.city,
          state_prov: raw.stateprov || tba.state_prov,
          country: raw.country || tba.country,
          start_date: (!isFinals(tba) && raw.dateStart?.slice(0, 10)) || tba.start_date,
          end_date: (!isFinals(tba) && raw.dateEnd?.slice(0, 10)) || tba.end_date,
        };
        const about = { event, code: wanted, eight: raw.allianceCount === "EightAlliance" };
        const dates = { start: event.start_date, end: event.end_date };
        if (settled) {
          cacheLife(eventLife(dates, true, now));
          return { ...about, scored: true, stamp: "" };
        }
        const [qual, playoff, awards] = await Promise.all([schedule(year, wanted, "qual"), schedule(year, wanted, "playoff"), awardsOf(year, wanted)]);
        const scored = qual.concat(playoff).some((m) => m.scoreRedFinal !== null);
        cacheLife(eventLife(dates, scored, now));
        return { ...about, scored, stamp: stampOf([qual, playoff, awards]) };
      }
    } catch {
      // FIRST isn't answering: TBA has the event too.
    }
  }

  const about = { event: tba, code: null, eight: false };
  const dates = { start: tba.start_date, end: tba.end_date };
  if (settled) {
    // Without FIRST by accident, look again tomorrow rather than in weeks.
    if (wanted) cacheLife("days");
    else cacheLife(eventLife(dates, true, now));
    return { ...about, scored: true, stamp: "" };
  }
  const [matches, awards] = await Promise.all([tbaEventMatchesFull(key), tbaEventAwards(key)]);
  const scored = matches.some((m) => m.alliances.red.score >= 0);
  cacheLife(eventLife(dates, scored, now));
  // Expected times change by the minute, so they don't count.
  return { ...about, scored, stamp: stampOf([matches.map((m) => [m.key, m.time, m.alliances.red, m.alliances.blue]), awards]) };
}

/** Checked outside "use cache", where errors lose their type. */
export const frcEventHead = cache(async (key: string): Promise<FrcEventHead | null> => {
  if (!hasTbaKey()) throw new MissingTbaKeyError();
  return savedHead(key);
});

/** FIRST's answer, or TBA's if FIRST has none or doesn't respond. */
async function either<T>(head: FrcEventHead, first: (code: string) => Promise<T>, tba: () => Promise<T>): Promise<T> {
  if (!head.code) return tba();
  const got = await first(head.code).catch(() => null);
  return got === null || (Array.isArray(got) && !got.length) ? tba() : got;
}

/** All pages of an event's teams. A page has 65. */
async function eventTeams(year: number, code: string): Promise<TbaTeam[]> {
  type Page = { teams: RawFrcTeam[] | null; pageTotal: number };
  const page = (n: number) => ask<Page>(`/${year}/teams?eventCode=${code}&page=${n}`);
  const first = await page(1);
  const rest = await Promise.all(Array.from({ length: Math.max(0, (first?.pageTotal ?? 1) - 1) }, (_, i) => page(i + 2)));
  return [first, ...rest].flatMap((p) => p?.teams ?? []).map(frcTeamInfo);
}

/**
 * An event's matches. TBA is asked only for what FIRST can't tell: always with `videos`, and otherwise
 * while matches are left to play, for the times they're expected.
 */
async function matchesOf(head: FrcEventHead, videos: boolean): Promise<TbaMatchFull[]> {
  const { event, code, eight } = head;
  if (!code) return tbaEventMatchesFull(event.key);
  const levels = eight ? (["qual", "playoff"] as const) : (["qual"] as const);
  const first = await Promise.all(
    levels.map(async (level) => {
      const games = await schedule(event.year, code, level);
      // Event pages use breakdowns only for the bonus points in quals.
      const wanted = games.some((m) => m.scoreRedFinal !== null) && (videos || level === "qual");
      const scores = wanted ? await list<RawFrcScores>("MatchScores", `/${event.year}/scores/${code}/${level}`) : [];
      return frcMatches(event.key, level, games, scores, event.timezone);
    }),
  ).catch(() => null);
  if (!first) return tbaEventMatchesFull(event.key);
  const mine = first.flat();
  const all = eight && mine.length > 0 && mine.every((m) => m.alliances.red.score >= 0);
  if (all && !videos) return mine;
  return joinMatches(mine, await tbaEventMatchesFull(event.key).catch(() => []));
}

export type FrcEventDetail = {
  teams: () => Promise<TbaTeam[]>;
  matches: () => Promise<TbaEventMatches>;
  rankings: () => Promise<TbaRankings | null>;
  alliances: () => Promise<TbaAlliance[]>;
  awards: () => Promise<TbaAward[]>;
  oprs: () => Promise<TbaOprs | null>;
};

/** The parts of an event, each on its own so that one can fail. Not cached here: the event loader saves what it builds from them. */
export function frcEventDetail(head: FrcEventHead): FrcEventDetail {
  const { event, scored } = head;
  const { key, year } = event;
  return {
    teams: () => (isFinals(event) ? tbaEventTeams(key) : either(head, (code) => eventTeams(year, code), () => tbaEventTeams(key))),
    matches: async () => withBonus(key, await matchesOf(head, false)),
    rankings: async () => (scored ? either(head, async (code) => frcRankings(await list<RawFrcRanking>("Rankings", `/${year}/rankings/${code}`)), () => tbaEventRankings(key)) : null),
    alliances: async () => (scored ? either(head, async (code) => frcAlliances(await list<RawFrcAlliance>("Alliances", `/${year}/alliances/${code}`)), () => tbaEventAlliances(key)) : []),
    awards: () => either(head, async (code) => frcAwards(await awardsOf(year, code)), () => tbaEventAwards(key)),
    oprs: async () => (scored ? tbaEventOprs(key) : null),
  };
}

/* ---------- matches ---------- */

/** After a new score the head changes, so this only picks up late videos and corrections. */
const LATE = 60 * 60;

/** An event's matches with full score breakdowns and videos, as one entry that all its match pages share. */
async function savedMatches(head: FrcEventHead): Promise<TbaMatchFull[]> {
  "use cache: remote";
  const { event, scored } = head;
  cacheTag(`frc-event:${event.key}`);
  const life = eventLife({ start: event.start_date, end: event.end_date }, scored, Date.now());
  cacheLife({ ...life, revalidate: Math.max(life.revalidate, LATE) });
  return matchesOf(head, true);
}

async function eventMatches(key: string): Promise<TbaMatchFull[]> {
  const head = await frcEventHead(key);
  return head ? savedMatches(head) : [];
}

export async function frcMatch(key: string): Promise<TbaMatchFull | null> {
  return (await eventMatches(key.split("_")[0])).find((m) => m.key === key) ?? null;
}

/** What the event's match list leaves out: score splits and videos, by match ("qm12"). */
export type FrcMatchExtras = Record<string, { red: ScoreParts | null; blue: ScoreParts | null; videos: { youtubeId: string | null; url: string }[] }>;

export async function frcEventMatchExtras(key: string): Promise<FrcMatchExtras> {
  const year = Number(key.slice(0, 4));
  return Object.fromEntries(
    (await eventMatches(key)).map((m) => [
      m.key.slice(m.key.indexOf("_") + 1),
      {
        red: frcParts(year, m.score_breakdown?.red, m.alliances.red.score),
        blue: frcParts(year, m.score_breakdown?.blue, m.alliances.blue.score),
        videos: (m.videos ?? []).flatMap((v): FrcMatchExtras[string]["videos"] =>
          v.type === "youtube"
            ? [{ youtubeId: v.key.split("?")[0], url: `https://www.youtube.com/watch?v=${v.key.replace("?", "&")}` }]
            : v.type === "tba"
              ? [{ youtubeId: null, url: `https://www.thebluealliance.com/match/${m.key}` }]
              : [],
        ),
      },
    ]),
  );
}

/* ---------- teams ---------- */

async function savedTeam(num: number): Promise<TbaTeam | null> {
  "use cache: remote";
  cacheLife("days");
  cacheTag(`frc-team:${num}`);
  const season = frcSeasonFor(new Date());
  const [first, tba] = await Promise.all([
    hasFrcKey() ? list<RawFrcTeam>("teams", `/${season}/teams?teamNumber=${num}`).catch(() => []) : [],
    tbaTeamUncached(num),
  ]);
  // A team that isn't in this season is still a team.
  return joinTeam(first[0] ? frcTeamInfo(first[0]) : null, tba);
}

export const frcTeam = cache(async (num: number): Promise<TbaTeam | null> => {
  if (!hasTbaKey()) throw new MissingTbaKeyError();
  return savedTeam(num);
});

/** The team's FIRST avatar for a season as a data URL (40×40 PNG), falling back to the year before. Not cached here: only /api/avatar uses it, and the CDN keeps its responses. */
export async function frcTeamAvatar(number: number, year: number): Promise<string | null> {
  if (hasFrcKey()) {
    try {
      for (const y of [year, year - 1]) {
        const [team] = await list<{ encodedAvatar: string | null }>("teams", `/${y}/avatars?teamNumber=${number}`);
        if (team?.encodedAvatar) return `data:image/png;base64,${team.encodedAvatar}`;
      }
    } catch {
      // TBA has copies.
    }
  }
  return tbaTeamAvatar(number, year);
}
