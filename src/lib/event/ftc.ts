import { ftcEventKind } from "@/lib/events/kind";
import { cleanRecipients, ftcStudentAward } from "./awards";
import { ftcParts } from "./score-parts";
import { oprReady, SOS_COL, strengthOfSchedule } from "./sos";
import { hasPreview } from "./tabs";
import { compareTeams, type TeamId } from "@/lib/team-id";
import { humanize } from "@/lib/humanize";
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import type { FtcAward, FtcMatch } from "@/lib/ftc-convert";
import { ftcEventDetail, ftcEventHead, type FtcEventHead } from "@/lib/ftc-first";
import { ftcEventOprs, type FtcOpr } from "@/lib/ftcscout";
import { isOver, place, spaced } from "@/lib/format";
import { eventLife, LIVE_LIFE } from "@/lib/ftc-life";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonFor, ftcSeasonLabel } from "@/lib/seasons";
import type { NAward, NChart, NEvent, NMatch, NRankCol, NRankRow } from "./types";

function toMatch(m: FtcMatch, order: number, season: number): NMatch {
  const s = m.scores;
  const base: Omit<NMatch, "level" | "series" | "seriesLabel" | "winsNeeded" | "finalsLevel"> = {
    key: String(m.id),
    slug: String(m.id),
    label: m.label,
    time: m.actual ?? m.scheduled,
    timeKind: m.actual ? "actual" : "scheduled",
    order,
    red: m.red,
    blue: m.blue,
    surrogates: m.surrogates,
    redScore: s?.red.total ?? null,
    blueScore: s?.blue.total ?? null,
    redParts: s && ftcParts(season, s.red),
    blueParts: s && ftcParts(season, s.blue),
  };
  switch (m.level) {
    case "Quals":
      return {
        ...base,
        redBonus: s?.red.bonus.length ? s.red.bonus : null,
        blueBonus: s?.blue.bonus.length ? s.blue.bonus : null,
        level: "qual",
        series: null,
        seriesLabel: null,
        winsNeeded: 1,
        finalsLevel: false,
      };
    case "DoubleElim":
      return { ...base, level: "playoff", series: `de${m.series}`, seriesLabel: `Match ${m.series}`, winsNeeded: 1, finalsLevel: false };
    case "Finals":
      return { ...base, level: "playoff", series: "f", seriesLabel: "Finals", winsNeeded: 2, finalsLevel: true };
    case "Semis": // best of 3, seasons before 2024
      return { ...base, level: "playoff", series: `sf${m.series}`, seriesLabel: `Semifinal ${m.series}`, winsNeeded: 2, finalsLevel: false };
  }
}

const AWARD_ORDER = [
  "Inspire", "Winner", "Finalist", "Think", "Connect", "Innovate", "Control", "Motivate", "Reach", "Sustain",
  "Design", "Promote", "Compass", "JudgesChoice", "TopRanked", "DivisionWinner", "DivisionFinalist",
  "ConferenceFinalist", "DeansListWinner", "DeansListFinalist", "DeansListSemiFinalist",
];
const AWARD_NAMES: Record<string, string> = {
  Winner: "Winning Alliance",
  Finalist: "Finalist Alliance",
  JudgesChoice: "Judges' Choice Award",
  TopRanked: "Top Ranked Team",
  DivisionWinner: "Division Winner",
  DivisionFinalist: "Division Finalist",
  ConferenceFinalist: "Conference Finalist",
};
const PLACE = ["", "", " — 2nd place", " — 3rd place"];

// The Compass Award goes to a mentor. Other awards naming a person (Dean's List, now Leadership) name a student, so
// those come without the name and show only the team.
function awards(list: FtcAward[], start: string): NAward[] {
  const groups = new Map<string, NAward & { sort: number }>();
  for (const a of list) {
    const teamAward = a.type === "Winner" || a.type === "Finalist";
    const name = (ftcStudentAward(a.type, start) ?? AWARD_NAMES[a.type] ?? `${spaced(a.type)} Award`) + (teamAward ? "" : (PLACE[a.placement] ?? ` — #${a.placement}`));
    const idx = AWARD_ORDER.indexOf(a.type);
    const g = groups.get(name) ?? { name, recipients: [], sort: (idx < 0 ? 99 : idx) * 10 + a.placement };
    g.recipients.push({ team: a.teamNumber, person: a.person, ...(/^(DeansList|Leadership)/.test(a.type) && { students: 1 }) });
    groups.set(name, g);
  }
  return [...groups.values()].sort((a, b) => a.sort - b.sort).map(({ name, recipients }) => ({ name, recipients: cleanRecipients(recipients) }));
}

const REMOTE_NOTE = "This was a remote event: each team played its matches alone, at home, and was ranked by its total points.";
const NO_OPR_NOTE = "FTCScout isn't responding, so this event's OPRs are missing for now.";

/** While an event is on, how often its OPRs and team list are looked at again without a new result, in seconds. */
const REFRESH = 10 * 60;

async function liveOprs(season: number, code: string): Promise<FtcOpr[]> {
  "use cache: remote";
  cacheLife({ stale: 5 * 60, revalidate: REFRESH, expire: 60 * 60 });
  return ftcEventOprs(season, code);
}

/** Null if FTCScout doesn't respond: the event then shows without them. */
const oprsOf = (head: FtcEventHead, live: boolean): Promise<FtcOpr[] | null> =>
  // Remote events have none.
  head.scored && !head.remote ? (live ? liveOprs : ftcEventOprs)(head.season, head.code).catch(() => null) : Promise.resolve([]);

/** Whether it's one of the event's days where it's held. */
function isOngoing(head: FtcEventHead, now: Date): boolean {
  let today = now.toISOString().slice(0, 10);
  try {
    today = new Intl.DateTimeFormat("en-CA", { timeZone: head.timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {} // a time zone we don't know
  return head.start <= today && today <= head.end;
}

/** Saved by everything in `head`, so a change in FIRST's data (see its `stamp`) makes a new copy. */
async function cachedFtcEvent(head: FtcEventHead): Promise<NEvent> {
  "use cache: remote";
  const { season, code } = head;
  cacheTag(`ftc-event:${season}:${code}`);
  const now = new Date();
  const life = eventLife(head, head.scored, now.getTime());
  const live = life === LIVE_LIFE;

  const [ev, oprs] = await Promise.all([ftcEventDetail(head), oprsOf(head, live)]);
  // Without the OPRs, try again soon, but keep what there is.
  cacheLife(oprs === null ? { ...life, revalidate: Math.min(life.revalidate, 5 * 60) } : { ...life, revalidate: Math.max(life.revalidate, REFRESH) });

  const matches = ev.matches.map((m, i) => toMatch(m, i, season));
  const opr = new Map(oprs?.map((o) => [o.team, o]));
  const sos = oprReady(matches, opr.size) ? strengthOfSchedule(matches, [...opr.keys()], (t) => opr.get(Number(t))?.npopr, 2) : new Map<TeamId, number>();

  const rankCols: NRankCol[] = head.remote
    ? [
        { key: "rp", label: "Points", digits: 0 },
        { key: "avg", label: "Avg", digits: 1 },
      ]
    : [
        { key: "rp", label: "RP", digits: 2 },
        ...(opr.size
          ? [
              { key: "npopr", label: "npOPR", digits: 1, leader: true },
              { key: "auto", label: "Auto OPR", digits: 1, leader: true },
              { key: "teleop", label: "TeleOp OPR", digits: 1, leader: true },
            ]
          : []),
        { key: "avg", label: "Avg (np)", digits: 1 },
        ...(sos.size ? [SOS_COL] : []),
      ];
  const rankings: NRankRow[] = ev.standings.map((t) => {
    const o = opr.get(t.team);
    return {
      rank: t.rank,
      team: t.team,
      record: head.remote ? null : `${t.wins}-${t.losses}-${t.ties}`,
      values: { rp: t.rp, npopr: o?.npopr ?? null, auto: o?.auto ?? null, teleop: o?.teleop ?? null, avg: t.avg, sos: sos.get(t.team) ?? null },
    };
  });

  const teamNames = new Map(ev.teams.map((t) => [t.number, t.name]));
  const points: NChart["points"] = rankings.flatMap((r) =>
    typeof r.values.auto === "number" && typeof r.values.teleop === "number"
      ? [{ team: r.team, name: teamNames.get(Number(r.team)) ?? "", v: r.values }]
      : [],
  );
  const chart: NChart | null =
    points.length < 3
      ? null
      : {
          axes: [
            { key: "teleop", label: "TeleOp OPR" },
            { key: "auto", label: "Auto OPR" },
            { key: "npopr", label: "npOPR" },
            { key: "avg", label: "Average score (no penalties)" },
          ],
          x: "teleop",
          y: "auto",
          total: "npopr",
          points,
          note: "OPR from FTCScout.",
        };

  const result: NEvent = {
    program: "ftc",
    basePath: `/ftc/event/${season}/${code}`,
    name: head.name,
    kind: ftcEventKind(head.type, head.name),
    week: "",
    seasonLabel: ftcSeasonLabel(season),
    seasonHref: `/events?program=ftc&season=${season}`,
    start: head.start,
    end: head.end,
    location: place(head.venue, head.city, head.state, head.country),
    live: isOngoing(head, now),
    over: isOver(head.end),
    preview: false,
    streams: head.stream ? [{ label: "stream", url: head.stream }] : [],
    external: [
      { label: "FTCScout", url: `https://ftcscout.org/events/${season}/${code}/matches` },
      { label: "FIRST", url: `https://ftc-events.firstinspires.org/${season}/${code}` },
    ],
    teams: ev.teams
      .map((t) => ({
        number: t.number,
        name: t.name,
        location: place(t.location.city, t.location.state, t.location.country),
        rookieYear: t.rookieYear,
      }))
      .sort((a, b) => compareTeams(a.number, b.number)),
    matches,
    // "movementRP" -> "Movement RP", "pollinator1RP" -> "Pollinator 1 RP"
    bonusLabels: ev.bonus.map((f) => `${humanize(f.replace(/RP$/, ""))} RP`),
    rankCols,
    rankings,
    chart,
    alliances: ev.alliances,
    awards: awards(ev.awards, head.start),
    notes: head.remote ? [REMOTE_NOTE] : oprs === null ? [NO_OPR_NOTE] : [],
  };
  return { ...result, preview: hasPreview(result, season >= ftcSeasonFor(new Date())) };
}

/** Remembered while a page is being made, since its title, header and content all need the event. */
export const loadFtcEvent = cache(async (season: number, code: string): Promise<NEvent | null> => {
  // Other seasons have no matches, or aren't set up yet.
  if (season < FTC_FIRST_SEASON || season > (await currentSeasons()).ftc) return null;
  const head = await ftcEventHead(season, code);
  return head && cachedFtcEvent(head);
});
