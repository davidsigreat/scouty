import { ftcEventKind } from "@/lib/events/kind";
import { cleanRecipients, ftcStudentAward } from "./awards";
import { ftcParts } from "./score-parts";
import { oprReady, SOS_COL, strengthOfSchedule } from "./sos";
import { hasPreview } from "./tabs";
import { compareTeams, type TeamId } from "@/lib/team-id";
import { humanize } from "@/lib/humanize";
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ftcEvent, type FtcEventDetail, type FtcMatch } from "@/lib/ftcscout";
import { isOver, place, spaced } from "@/lib/format";
import { eventLife, LIVE_LIFE } from "@/lib/ftc-life";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonFor, ftcSeasonLabel } from "@/lib/seasons";
import type { NAlliance, NAward, NChart, NEvent, NMatch, NRankCol, NRankRow } from "./types";

function toMatch(m: FtcMatch, order: number, rpFields: string[], season: number): NMatch {
  const side = (alliance: "Red" | "Blue") =>
    m.teams
      .filter((t) => t.alliance === alliance)
      .sort((a, b) => a.station.localeCompare(b.station))
      .map((t) => t.teamNumber);
  const s = m.scores?.red && m.scores.blue ? { red: m.scores.red, blue: m.scores.blue } : null;
  const base: Omit<NMatch, "level" | "series" | "seriesLabel" | "winsNeeded" | "finalsLevel"> = {
    key: String(m.id),
    slug: String(m.id),
    label: m.description,
    time: m.actualStartTime ?? m.scheduledStartTime,
    timeKind: m.actualStartTime ? "actual" : "scheduled",
    order,
    red: side("Red"),
    blue: side("Blue"),
    surrogates: m.teams.filter((t) => t.surrogate).map((t) => t.teamNumber),
    redScore: s?.red.totalPoints ?? null,
    blueScore: s?.blue.totalPoints ?? null,
    redParts: s ? ftcParts(season, s.red) : null,
    blueParts: s ? ftcParts(season, s.blue) : null,
  };
  switch (m.tournamentLevel) {
    case "Quals":
      return {
        ...base,
        redBonus: s && rpFields.length ? rpFields.map((f) => s.red[f] === true) : null,
        blueBonus: s && rpFields.length ? rpFields.map((f) => s.blue[f] === true) : null,
        level: "qual",
        series: null,
        seriesLabel: null,
        winsNeeded: 1,
        finalsLevel: false,
      };
    case "DoubleElim":
      return {
        ...base,
        level: "playoff",
        series: `de${m.series}`,
        seriesLabel: `Match ${m.series}`,
        winsNeeded: 1,
        finalsLevel: false,
      };
    case "Finals":
      return { ...base, level: "playoff", series: "f", seriesLabel: "Finals", winsNeeded: 2, finalsLevel: true };
    default: // "Semis" (best of 3, seasons before 2023)
      return {
        ...base,
        level: "playoff",
        series: `sf${m.series}`,
        seriesLabel: `Semifinal ${m.series}`,
        winsNeeded: 2,
        finalsLevel: false,
      };
  }
}

/** FTCScout has no alliance list: rebuild alliances from playoff matches (allianceRole) and seed by captain rank. */
function deriveAlliances(ev: FtcEventDetail): NAlliance[] {
  const ranks = new Map(ev.teams.map((t) => [t.teamNumber, t.stats?.rank ?? 9999]));
  const roleOrder: Record<string, number> = { Captain: 0, FirstPick: 1, SecondPick: 2, Solo: 0 };
  const byCaptain = new Map<number, Map<number, number>>(); // captain -> (team -> role order)

  for (const m of ev.matches) {
    if (m.tournamentLevel === "Quals") continue;
    for (const color of ["Red", "Blue"] as const) {
      const side = m.teams.filter((t) => t.alliance === color);
      if (!side.length) continue;
      const captain = side.find((t) => t.allianceRole === "Captain")?.teamNumber ?? Math.min(...side.map((t) => t.teamNumber));
      const members = byCaptain.get(captain) ?? new Map<number, number>();
      for (const t of side) members.set(t.teamNumber, roleOrder[t.allianceRole] ?? 3);
      byCaptain.set(captain, members);
    }
  }

  return [...byCaptain.entries()]
    .sort(([a], [b]) => (ranks.get(a) ?? 9999) - (ranks.get(b) ?? 9999))
    .map(([, members], i) => ({
      seed: i + 1,
      name: `Alliance ${i + 1}`,
      teams: [...members.entries()].sort((a, b) => a[1] - b[1]).map(([t]) => t),
      backup: null,
    }));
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

// The Compass Award goes to a mentor; other awards naming a person (Dean's List, now Leadership) name a student, so
// those show only the team.
function awards(ev: FtcEventDetail): NAward[] {
  const groups = new Map<string, NAward & { sort: number }>();
  for (const a of ev.awards) {
    const teamAward = a.type === "Winner" || a.type === "Finalist";
    const name = (ftcStudentAward(a.type, ev.start) ?? AWARD_NAMES[a.type] ?? `${spaced(a.type)} Award`) + (teamAward ? "" : (PLACE[a.placement] ?? ` — #${a.placement}`));
    const idx = AWARD_ORDER.indexOf(a.type);
    const g = groups.get(name) ?? { name, recipients: [], sort: (idx < 0 ? 99 : idx) * 10 + a.placement };
    g.recipients.push({ team: a.teamNumber, person: a.type === "Compass" ? a.personName : null, ...(/^(DeansList|Leadership)/.test(a.type) && { students: 1 }) });
    groups.set(name, g);
  }
  return [...groups.values()].sort((a, b) => a.sort - b.sort).map(({ name, recipients }) => ({ name, recipients: cleanRecipients(recipients) }));
}

const REMOTE_NOTE = "This was a remote event: each team played its matches alone, at home, and was ranked by its total points.";

async function cachedFtcEvent(season: number, code: string): Promise<NEvent | null> {
  "use cache: remote";
  cacheTag(`ftc-event:${season}:${code}`);

  const loaded = await ftcEvent(season, code);
  const scored = loaded?.event.matches.some((m) => m.scores) ?? false;
  cacheLife(loaded?.complete ? eventLife(loaded.event, scored, Date.now()) : LIVE_LIFE);
  if (!loaded) return null;
  const ev = loaded.event;

  // A remote event's matches are one team's runs at home, with no alliances to show.
  const matches = (ev.remote ? [] : [...ev.matches]).sort((a, b) => a.id - b.id).map((m, i) => toMatch(m, i, ev.rpFields, season));
  const opr = new Map(ev.teams.flatMap((t) => (t.stats?.opr ? [[t.teamNumber, t.stats.opr.totalPointsNp] as const] : [])));
  const sos = oprReady(matches, opr.size) ? strengthOfSchedule(matches, [...opr.keys()], (t) => opr.get(Number(t)), 2) : new Map<TeamId, number>();

  const rankCols: NRankCol[] = ev.remote
    ? [
        { key: "rp", label: "Points", digits: 0 },
        { key: "avg", label: "Avg", digits: 1 },
      ]
    : [
        { key: "rp", label: "RP", digits: 2 },
        { key: "npopr", label: "npOPR", digits: 1, leader: true },
        { key: "auto", label: "Auto OPR", digits: 1, leader: true },
        { key: "teleop", label: "TeleOp OPR", digits: 1, leader: true },
        { key: "avg", label: "Avg (np)", digits: 1 },
        ...(sos.size ? [SOS_COL] : []),
      ];
  const rankings: NRankRow[] = ev.teams
    .filter((t) => t.stats)
    .map(({ teamNumber, stats }) => ({
      rank: stats!.rank,
      team: teamNumber,
      record: ev.remote ? null : `${stats!.wins}-${stats!.losses}-${stats!.ties}`,
      values: {
        rp: stats!.rp,
        npopr: stats!.opr?.totalPointsNp ?? null,
        auto: stats!.opr?.autoPoints ?? null,
        teleop: stats!.opr?.dcPoints ?? null,
        avg: stats!.avg.totalPointsNp,
        sos: sos.get(teamNumber) ?? null,
      },
    }))
    .sort((a, b) => a.rank - b.rank);

  const teamNames = new Map(ev.teams.map((t) => [t.teamNumber, t.team.name]));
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
    name: ev.name,
    kind: ftcEventKind(ev.type, ev.name),
    week: "",
    seasonLabel: ftcSeasonLabel(season),
    seasonHref: `/events?program=ftc&season=${season}`,
    start: ev.start,
    end: ev.end,
    location: place(ev.location.venue, ev.location.city, ev.location.state, ev.location.country),
    live: ev.ongoing,
    over: isOver(ev.end),
    preview: false,
    streams: ev.liveStreamURL ? [{ label: "stream", url: ev.liveStreamURL }] : [],
    external: [
      { label: "FTCScout", url: `https://ftcscout.org/events/${season}/${code}/matches` },
      { label: "FIRST", url: `https://ftc-events.firstinspires.org/${season}/${code}` },
    ],
    teams: ev.teams
      .map((t) => ({
        number: t.teamNumber,
        name: t.team.name,
        location: place(t.team.location.city, t.team.location.state, t.team.location.country),
        rookieYear: t.team.rookieYear,
      }))
      .sort((a, b) => compareTeams(a.number, b.number)),
    matches,
    // "movementRp" -> "Movement RP", "pollinator1Rp" -> "Pollinator 1 RP"
    bonusLabels: ev.rpFields.map((f) => `${humanize(f.replace(/Rp$/, ""))} RP`),
    rankCols,
    rankings,
    chart,
    alliances: deriveAlliances(ev),
    awards: awards(ev),
    notes: ev.remote ? [REMOTE_NOTE] : [],
  };
  return { ...result, preview: hasPreview(result, season >= ftcSeasonFor(new Date())) };
}

export async function loadFtcEvent(season: number, code: string): Promise<NEvent | null> {
  // FTCScout answers other seasons with an error, which would look like it's down.
  if (season < FTC_FIRST_SEASON || season > (await currentSeasons()).ftc) return null;
  return cachedFtcEvent(season, code);
}
