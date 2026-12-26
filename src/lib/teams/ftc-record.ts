import "server-only";
import { ftcEventKind } from "@/lib/events/kind";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { NEvent } from "@/lib/event/types";
import { ftcSeason } from "@/lib/ftc-epa/season";
import type { FtcTeamDetail } from "@/lib/ftc-first";
import { currentSeasons } from "@/lib/seasons";
import type { RecentMatch } from "@/lib/prep/predict";
import { eventRecord, type WLT } from "./record";

/** Events that don't count toward a season record, like FRC offseason events. */
const UNOFFICIAL = new Set(["Scrimmage", "OffSeason", "PracticeDay", "DemoExhibition", "Workshop", "Kickoff", "VolunteerSignup"]);
/** Since 2026-27 many scrimmages are filed as "NonAdvancement"; ftcEventKind tells them apart by name. */
export const isScrimmage = (e: { type: string; name: string }) => ftcEventKind(e.type, e.name).code === "SC";

/** Whether an event counts toward a team's season. */
export const isOfficialFtc = (e: { type: string; name: string }) => !UNOFFICIAL.has(e.type) && !isScrimmage(e);

export type FtcSeasonSummary = {
  /** Over the season's official in-person events, playoffs included. Null if it hasn't played. */
  record: WLT | null;
  /** Over its scrimmages, which don't count toward `record`. Null if it hasn't played any. */
  scrimmages: WLT | null;
  /** Best of each OPR at any event. Null without any. */
  best: { npopr: number; auto: number; teleop: number } | null;
  /** Latest matches, newest first. */
  recent: RecentMatch[];
};

const wlt = ([wins, losses, ties]: number[]): WLT | null => (wins + losses + ties ? { wins, losses, ties } : null);

/**
 * A team's season from the table of every team (see ftc-season), up to an hour old. For looking at
 * many teams at once: it costs no request per team. Throws while the table isn't ready.
 */
export async function ftcSeasonSummary(team: number, season: number): Promise<FtcSeasonSummary> {
  const all = await ftcSeason(season);
  if (!all) throw new Error("FTC season stats aren't ready yet, try again in a minute");
  const t = all.teams[team];
  if (!t) return { record: null, scrimmages: null, best: null, recent: [] };
  return {
    record: wlt(t.w.slice(0, 3)),
    scrimmages: wlt(t.w.slice(3)),
    best: t.o && { npopr: t.o[0], auto: t.o[1], teleop: t.o[2] },
    recent: t.m.map(([us, them]) => ({ us, them, result: us > them ? "W" : us < them ? "L" : "T" })),
  };
}

/** A team's in-person events so far that have loaded, in date order. Null for ones that didn't. */
export async function ftcTeamEvents(team: FtcTeamDetail): Promise<{ event: FtcTeamDetail["events"][number]; loaded: NEvent | null }[]> {
  const { today } = await currentSeasons();
  const started = team.events.filter((e) => !e.remote && e.start <= today && !ftcEventKind(e.type, e.name).noMatches);
  return Promise.all(started.map(async (event) => ({ event, loaded: await loadFtcEvent(event.season, event.code).catch(() => null) })));
}

/** One team's record, from its events' own pages, so it's as fresh as they are. */
export async function ftcTeamRecord(team: FtcTeamDetail): Promise<{ record: WLT | null; scrimmages: WLT | null }> {
  const total = { official: [0, 0, 0], scrimmage: [0, 0, 0] };
  for (const { event, loaded } of await ftcTeamEvents(team)) {
    const kind = isOfficialFtc(event) ? "official" : isScrimmage(event) ? "scrimmage" : null;
    if (!kind || !loaded) continue;
    const r = eventRecord(loaded, team.number);
    [r.wins, r.losses, r.ties].forEach((n, i) => (total[kind][i] += n));
  }
  return { record: wlt(total.official), scrimmages: wlt(total.scrimmage) };
}

export type FtcBest = { value: number; /** In the world. Null until the season's table is ready. */ rank: number | null };

/** Its own events are enough for everything but world ranks, so a page needn't wait long for the table. */
const TABLE_WAIT_MS = 2000;

/** A team's best OPRs in a season and their world ranks. Null if it has none. */
export async function ftcTeamBest(team: FtcTeamDetail, season: number): Promise<{ total: FtcBest; auto: FtcBest; teleop: FtcBest; count: number } | null> {
  const all = await ftcSeason(season, TABLE_WAIT_MS);
  const t = all?.teams[team.number];
  if (all && t?.o && t.r) {
    const best = (i: number): FtcBest => ({ value: t.o![i], rank: t.r![i] });
    return { total: best(0), auto: best(1), teleop: best(2), count: all.count };
  }
  const rows = (await ftcTeamEvents(team)).flatMap(({ loaded }) => loaded?.rankings.filter((r) => r.team === team.number) ?? []);
  const top = (key: string): FtcBest | null => {
    const values = rows.flatMap((r) => (typeof r.values[key] === "number" ? [r.values[key]] : []));
    return values.length ? { value: Math.max(...values), rank: null } : null;
  };
  const [total, auto, teleop] = [top("npopr"), top("auto"), top("teleop")];
  return total && auto && teleop ? { total, auto, teleop, count: 0 } : null;
}
