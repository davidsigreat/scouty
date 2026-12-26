import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { frcEventDetail, frcEventHead, type FrcEventHead } from "@/lib/frc-first";
import { sortMatches, type TbaEventMatches } from "@/lib/tba";
import { SB_FIRST_YEAR, sbEventEpas } from "@/lib/statbotics";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";
import { isLive, place } from "@/lib/format";
import { frcEventSeason } from "@/lib/events/filters";
import { frcEventKind } from "@/lib/events/kind";
import { cleanRecipients } from "./awards";
import { oprReady, SOS_COL, strengthOfSchedule } from "./sos";
import { hasPreview } from "./tabs";
import { compareTeams, teamIdFromKey, teamNumberOf, type TeamId } from "@/lib/team-id";
import { eventLife, LIVE_LIFE } from "@/lib/ftc-life";
import { currentSeasons } from "@/lib/seasons";
import type { NAlliance, NAward, NChart, NEvent, NMatch, NRankCol, NRankRow, NTeam } from "./types";

const LEVEL_NAME: Record<string, string> = { ef: "Eighthfinal", qf: "Quarterfinal", sf: "Semifinal" };

export function toMatch(m: TbaEventMatches["matches"][number], order: number, year: number): NMatch {
  const score = (s: number) => (s >= 0 ? s : null);
  const time = m.actual_time ?? m.predicted_time ?? m.time;
  const base: Pick<NMatch, "key" | "slug" | "time" | "timeKind" | "order" | "red" | "blue" | "surrogates" | "redScore" | "blueScore"> = {
    key: m.key,
    slug: m.key.slice(m.key.indexOf("_") + 1),
    time: time ? new Date(time * 1000).toISOString() : null,
    timeKind: m.actual_time ? "actual" : m.predicted_time ? "predicted" : "scheduled",
    order,
    red: m.alliances.red.team_keys.map(teamIdFromKey),
    blue: m.alliances.blue.team_keys.map(teamIdFromKey),
    surrogates: [...(m.alliances.red.surrogate_team_keys ?? []), ...(m.alliances.blue.surrogate_team_keys ?? [])].map(teamIdFromKey),
    redScore: score(m.alliances.red.score),
    blueScore: score(m.alliances.blue.score),
  };
  if (m.comp_level === "qm") {
    return { ...base, redBonus: m.bonus?.red ?? null, blueBonus: m.bonus?.blue ?? null, label: `Q${m.match_number}`, level: "qual", series: null, seriesLabel: null, winsNeeded: 1, finalsLevel: false };
  }
  if (m.comp_level === "f") {
    return { ...base, label: `F${m.match_number}`, level: "playoff", series: "f1", seriesLabel: "Finals", winsNeeded: 2, finalsLevel: true };
  }
  // Since 2023 FRC uses double elimination: "sf" sets are bracket matches 1–13, one game each (replays on ties).
  const doubleElim = year >= 2023 && m.comp_level === "sf";
  if (doubleElim) {
    const replay = m.match_number > 1 ? ` (replay)` : "";
    return {
      ...base,
      label: `M${m.set_number}${replay}`,
      level: "playoff",
      series: `sf${m.set_number}`,
      seriesLabel: `Match ${m.set_number}`,
      winsNeeded: 1,
      finalsLevel: false,
    };
  }
  const short = m.comp_level.toUpperCase();
  return {
    ...base,
    label: `${short}${m.set_number}-${m.match_number}`,
    level: "playoff",
    series: `${m.comp_level}${m.set_number}`,
    seriesLabel: `${LEVEL_NAME[m.comp_level] ?? short} ${m.set_number}`,
    winsNeeded: 2,
    finalsLevel: false,
  };
}

/**
 * Awards whose winners' names we show: Woodie Flowers (3, mentors) and Volunteer of the Year (5).
 * Anything else naming a person may name a student, so it shows only the team.
 */
const ADULT_AWARDS = new Set([3, 5]);

/** Goes to students: the FIRST Leadership Award, called the Dean's List Award before 2026. */
const STUDENT_AWARD = 4;

/** TBA's team list leaves out second robots ("4414B"), so add the ones that were ranked or played. */
function withExtraRobots(teams: NTeam[], seen: TeamId[]): NTeam[] {
  const byNumber = new Map(teams.map((t) => [t.number, t]));
  const extra = [...new Set(seen)]
    .filter((id) => typeof id === "string" && !byNumber.has(id))
    .map((id): NTeam => {
      const main = byNumber.get(teamNumberOf(id));
      return { number: id, name: main?.name ?? "", location: main?.location ?? "", rookieYear: main?.rookieYear ?? null };
    });
  return [...teams, ...extra].sort((a, b) => compareTeams(a.number, b.number));
}

/** A new score or award changes the head, so in between this only picks up new OPR, EPA and expected times. */
const REFRESH = 15 * 60;

/** Saved by the event's `head`, so it's only worked out again when something changed. */
async function cachedFrcEvent(head: FrcEventHead): Promise<NEvent> {
  "use cache: remote";
  const ev = head.event;
  const key = ev.key;
  cacheTag(`frc-event:${key}`);
  const parts = frcEventDetail(head);

  // Secondary sources may fail independently; the event page still renders what it has.
  let complete = true;
  const soft = <T>(p: Promise<T>, fallback: T) =>
    p.catch(() => {
      complete = false;
      return fallback;
    });
  const [teams, matchData, rankings, oprs, alliances, awards, epas, { today }] = await Promise.all([
    soft(parts.teams(), []),
    soft(parts.matches(), { matches: [], bonusLabels: [] }),
    soft(parts.rankings(), null),
    soft(parts.oprs(), null),
    soft(parts.alliances(), []),
    soft(parts.awards(), []),
    soft(sbEventEpas(key), {}),
    currentSeasons(),
  ]);
  // With a part missing, try again in a minute rather than keep it that way for weeks.
  const scored = matchData.matches.some((m) => m.alliances.red.score >= 0);
  const life = eventLife({ start: ev.start_date, end: ev.end_date }, scored, Date.now());
  cacheLife(complete ? { ...life, revalidate: Math.max(life.revalidate, REFRESH) } : LIVE_LIFE);

  const notes: string[] = [];
  const hasEpa = Object.keys(epas).length > 0;
  if (!hasEpa) notes.push(ev.year < SB_FIRST_YEAR ? `EPA starts in ${SB_FIRST_YEAR}, so there's none for this event.` : complete ? "Statbotics has no EPA for this event." : "EPA is unavailable right now (Statbotics didn't respond).");

  const nMatches = sortMatches(matchData.matches).map((m, i) => toMatch(m, i, ev.year));
  const ranked = (rankings?.rankings ?? []).map((r) => teamIdFromKey(r.team_key));
  const schedule = (rating: (t: TeamId) => number | null | undefined) => strengthOfSchedule(nMatches, ranked, rating, 3);
  let sos = schedule((t) => epas[Number(t)]?.total);
  if (!sos.size && oprReady(nMatches, ranked.length)) sos = schedule((t) => oprs?.oprs?.[`frc${t}`]);

  const firstSort = rankings?.sort_order_info?.[0];
  const rankCols: NRankCol[] = [
    ...(firstSort ? [{ key: "rs", label: firstSort.name, digits: firstSort.precision }] : []),
    { key: "opr", label: "OPR", digits: 1, leader: true },
    ...(hasEpa ? [{ key: "epa", label: "EPA", digits: 1, leader: true }] : []),
    { key: "ccwm", label: "CCWM", digits: 1 },
    ...(sos.size ? [SOS_COL] : []),
  ];
  const rankRows: NRankRow[] = (rankings?.rankings ?? []).map((r) => {
    const n = teamIdFromKey(r.team_key);
    return {
      rank: r.rank,
      team: n,
      record: r.record ? `${r.record.wins}-${r.record.losses}-${r.record.ties}` : null,
      values: {
        rs: r.sort_orders?.[0] ?? null,
        opr: oprs?.oprs?.[r.team_key] ?? null,
        epa: (typeof n === "number" ? epas[n]?.total : null) ?? null,
        ccwm: oprs?.ccwms?.[r.team_key] ?? null,
        sos: sos.get(n) ?? null,
      },
    };
  });

  const nTeams: NTeam[] = teams.map((t) => ({
    number: t.team_number,
    name: t.nickname,
    location: place(t.city, t.state_prov, t.country),
    rookieYear: t.rookie_year,
  }));

  const nAlliances: NAlliance[] = alliances.map((a, i) => ({
    seed: i + 1,
    name: a.name || `Alliance ${i + 1}`,
    teams: a.picks.map(teamIdFromKey),
    backup: a.backup?.in ? teamIdFromKey(a.backup.in) : null,
  }));

  const nAwards: NAward[] = [...awards]
    .sort((a, b) => a.award_type - b.award_type)
    .map((a) => ({
      name: a.name,
      recipients: cleanRecipients(
        a.recipient_list.map((r) => ({
          team: r.team_key ? teamIdFromKey(r.team_key) : null,
          person: ADULT_AWARDS.has(a.award_type) ? r.awardee : null,
          ...(a.award_type === STUDENT_AWARD && { students: 1 }),
        })),
      ),
    }));

  const casts = ev.webcasts.filter((w) => w.type === "twitch" || w.type === "youtube");
  const streams = casts.map((w, i) => {
    const label = w.type === "twitch" ? "Twitch" : "YouTube";
    const nth = casts.slice(0, i + 1).filter((x) => x.type === w.type).length;
    const many = casts.filter((x) => x.type === w.type).length > 1;
    return {
      label: many ? `${label} (${nth})` : label,
      url: w.type === "twitch" ? `https://twitch.tv/${w.channel}` : `https://youtube.com/watch?v=${w.channel}`,
    };
  });

  const allTeams = withExtraRobots(nTeams, [...rankRows.map((r) => r.team), ...nMatches.flatMap((m) => [...m.red, ...m.blue])]);
  const rowOf = new Map(rankRows.map((r) => [r.team, r.values]));
  const points: NChart["points"] = allTeams.flatMap((t) => {
    const e = typeof t.number === "number" ? epas[t.number] : undefined;
    if (!e || e.auto === null || e.teleop === null || e.endgame === null) return [];
    const r = rowOf.get(t.number);
    const v = { teleop: e.teleop, ae: e.auto + e.endgame, epa: e.total, auto: e.auto, endgame: e.endgame, opr: r?.opr ?? null, ccwm: r?.ccwm ?? null };
    return [{ team: t.number, name: t.name, v }];
  });
  const chart: NChart | null =
    points.length < 3
      ? null
      : {
          axes: [
            { key: "teleop", label: "Teleop EPA" },
            { key: "ae", label: "Auto + Endgame EPA" },
            { key: "epa", label: "Total EPA" },
            { key: "auto", label: "Auto EPA" },
            { key: "endgame", label: "Endgame EPA" },
            ...(points.some((p) => p.v.opr !== null) ? [{ key: "opr", label: "OPR" }, { key: "ccwm", label: "CCWM" }] : []),
          ],
          x: "teleop",
          y: "ae",
          total: "epa",
          points,
          note: "EPA from Statbotics.",
        };

  const result: NEvent = {
    program: "frc",
    basePath: `/frc/event/${key}`,
    name: ev.name,
    kind: frcEventKind(ev.event_type),
    week: ev.week !== null ? `Week ${ev.week + 1}` : "",
    seasonLabel: String(ev.year),
    seasonHref: `/events?program=frc&season=${frcEventSeason(ev.year)}`,
    start: ev.start_date,
    end: ev.end_date,
    location: place(ev.location_name, ev.city, ev.state_prov, ev.country),
    live: isLive(ev.start_date, ev.end_date, today),
    over: ev.end_date < today,
    preview: false,
    streams,
    external: [
      { label: "TBA", url: `https://www.thebluealliance.com/event/${key}` },
      { label: "Statbotics", url: `${STATBOTICS_SITE}/event/${key}` },
      { label: "FIRST", url: `https://frc-events.firstinspires.org/${ev.year}/${ev.event_code.toUpperCase()}` },
    ],
    teams: allTeams,
    matches: nMatches,
    bonusLabels: matchData.bonusLabels,
    rankCols,
    rankings: rankRows,
    chart,
    alliances: nAlliances,
    awards: nAwards,
    notes,
  };
  return { ...result, preview: hasPreview(result, ev.year >= Number(today.slice(0, 4))) };
}

/** Remembered while a page is being made, since its title, header and content all need the event. */
export const loadFrcEvent = cache(async (key: string): Promise<NEvent | null> => {
  const head = await frcEventHead(key);
  return head && cachedFrcEvent(head);
});
