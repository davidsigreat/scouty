/** Who earned a spot at the FIRST Championship ("Worlds"), worked out from what each source says. Pure, so it can be tested. */
import { regionsOf } from "../events/filters.ts";
import { inRegion, type Region } from "../regions/list.ts";

export type Program = "frc" | "ftc";

export type WorldsTeam = {
  n: number;
  name: string;
  state: string | null;
  country: string | null;
  /** How the spot was earned: "Regional Winner", "#2". "" if the source doesn't say. */
  how: string;
  /** "absent": earned a spot, but wasn't on the team list once Worlds began. */
  status: "in" | "declined" | "absent";
};

/** Where spots are earned: a championship, regional or district, or a list such as the regional pool. */
export type WorldsGroup = {
  key: string;
  title: string;
  href: string | null;
  start: string | null;
  end: string | null;
  where: string;
  state: string | null;
  country: string | null;
  /** Worlds spots given out here, where the source says. */
  spots: number | null;
  /** "pending": over, but who advanced isn't posted. "error": the source didn't answer. */
  progress: "open" | "pending" | "error" | "done";
  teams: WorldsTeam[];
  /** On a region's list: an event somewhere else, where teams from the region won their spot. */
  away?: true;
};

export type WorldsSeason = { groups: WorldsGroup[]; /** When Worlds starts. */ worlds: string | null; /** Checked against the teams that were at Worlds. */ checked: boolean };

type TeamInfo = { name: string; state: string | null; country: string | null };
export type TeamLookup = (n: number) => TeamInfo | undefined;

const team = (n: number, lookup: TeamLookup, how: string, status: WorldsTeam["status"]): WorldsTeam => {
  const t = lookup(n);
  return { n, name: t?.name ?? "", state: t?.state ?? null, country: t?.country ?? null, how, status };
};

const byDate = (a: WorldsGroup, b: WorldsGroup) => (a.start ?? "9999").localeCompare(b.start ?? "9999") || a.title.localeCompare(b.title);

/* ---------- FTC ---------- */

export type FtcAdvSlot = { team: number | null; slot: number; criteria: string | null; declined: boolean; status: string };
export type FtcEventInfo = { code: string; name: string; start: string; end: string; where: string; state: string | null; country: string | null };
/** What one championship says: its list, null before it's posted, or "error". */
export type FtcAdvancement = FtcAdvSlot[] | null | "error";

const ftcGroup = (season: number, code: string, ev: FtcEventInfo | undefined): Omit<WorldsGroup, "spots" | "progress" | "teams"> => ({
  key: code,
  title: ev?.name ?? code,
  href: ev ? `/ftc/event/${season}/${code}` : null,
  start: ev?.start ?? null,
  end: ev?.end ?? null,
  where: ev?.where ?? "",
  state: ev?.state ?? null,
  country: ev?.country ?? null,
});

/** Since 2025 advancement goes by points, so the place in line says more than "Points". */
const ftcHow = (s: FtcAdvSlot) => (!s.criteria || s.criteria === "Points" ? `#${s.slot}` : s.criteria);

/**
 * 2025–26 on: each championship lists its advancing teams in order, and the first `reserved` go to
 * Worlds (the rest to Premier Events). FIRST doesn't publish declines, so once Worlds has begun its
 * own team list (`attended`) decides who went, including teams moved up the line.
 */
export function ftcFromSlots(p: {
  season: number;
  allocations: { code: string; reserved: number }[];
  events: Map<string, FtcEventInfo>;
  advancement: Map<string, FtcAdvancement>;
  lookup: TeamLookup;
  attended: Set<number> | null;
  worlds: string | null;
  today: string;
}): WorldsSeason {
  const placed = new Set<number>();
  const groups = p.allocations
    .filter((a) => a.reserved > 0)
    .map((a): WorldsGroup => {
      const ev = p.events.get(a.code);
      const adv = p.advancement.get(a.code) ?? null;
      const base = { ...ftcGroup(p.season, a.code, ev), spots: a.reserved };
      if (adv === "error") return { ...base, progress: "error", teams: [] };
      const line = (adv ?? []).filter((s): s is FtcAdvSlot & { team: number } => s.team !== null && s.status === "FIRST");
      if (!line.length) return { ...base, progress: ev && ev.end.slice(0, 10) < p.today ? "pending" : "open", teams: [] };
      const teams: WorldsTeam[] = [];
      let taken = 0;
      for (const s of line) {
        const earned = taken < a.reserved;
        const went = p.attended?.has(s.team) ?? false;
        if (!earned && !went) continue;
        if (s.declined) {
          teams.push(team(s.team, p.lookup, ftcHow(s), "declined"));
          continue;
        }
        if (earned) taken++;
        teams.push(team(s.team, p.lookup, ftcHow(s), p.attended && !went ? "absent" : "in"));
        placed.add(s.team);
      }
      return { ...base, progress: "done", teams };
    });
  const rest = [...(p.attended ?? [])].filter((n) => !placed.has(n)).sort((a, b) => a - b);
  if (rest.length) groups.push(otherGroup(rest.map((n) => team(n, p.lookup, "", "in"))));
  return { groups: groups.sort(byDate), worlds: p.worlds, checked: p.attended !== null };
}

const otherGroup = (teams: WorldsTeam[]): WorldsGroup => ({
  key: "other",
  title: "Other teams at Worlds",
  href: null,
  start: null,
  end: null,
  where: "",
  state: null,
  country: null,
  spots: null,
  progress: "done",
  teams,
});

/** 2022–23 to 2024–25: FIRST lists everyone who advanced to Worlds, and from where. */
export function ftcFromSources(p: {
  season: number;
  sources: { from: string | null; slots: FtcAdvSlot[] }[];
  events: Map<string, FtcEventInfo>;
  lookup: TeamLookup;
  worlds: string | null;
}): WorldsSeason {
  const groups = p.sources.flatMap((s): WorldsGroup[] => {
    const teams = s.slots.filter((x): x is FtcAdvSlot & { team: number } => x.team !== null).map((x) => team(x.team, p.lookup, ftcHow(x), x.declined ? "declined" : "in"));
    if (!teams.length) return [];
    if (!s.from) return [otherGroup(teams)];
    return [{ ...ftcGroup(p.season, s.from, p.events.get(s.from)), spots: null, progress: "done", teams }];
  });
  // Teams with no known source can come in several parts.
  const other = groups.filter((g) => g.key === "other");
  return { groups: [...groups.filter((g) => g.key !== "other"), ...(other.length ? [otherGroup(other.flatMap((g) => g.teams))] : [])].sort(byDate), worlds: p.worlds, checked: false };
}

/* ---------- FRC ---------- */

export type FrcRegional = { cmp: boolean; cmp_status: string; qualifying_event?: string; qualifying_award_name?: string; qualifying_pool_week?: number };
export type FrcDistrict = {
  key: string;
  name: string;
  advancement: { teams: Record<string, { cmp: boolean }> | null; cutoffs: { cmp_declines: string[]; cmp_qualification: Record<string, string> } | null } | null;
};
export type FrcEventInfo = { key: string; name: string; start: string; end: string; where: string; state: string | null; country: string | null; type: number; district: string | null };

/** The Blue Alliance's names for how a district team got in. */
const METHODS: Record<string, string> = {
  district_points: "District points",
  waitlist: "Waitlist",
  original_and_sustaining: "Original team",
  hall_of_fame: "Hall of Fame",
  prior_year_cmp_winner: "Last year's champion",
  prior_year_cmp_impact: "Last year's Impact Award",
  prior_year_cmp_engineering_inspiration: "Last year's Engineering Inspiration",
  regional_winner: "Regional winner",
  regional_impact: "Regional Impact Award",
  regional_engineering_inspiration: "Regional Engineering Inspiration",
  regional_wildcard: "Regional wildcard",
  dcmp_winner: "District champion",
  dcmp_impact: "Impact Award",
  dcmp_engineering_inspiration: "Engineering Inspiration",
  dcmp_rookie_all_star: "Rookie All Star",
};
const frcHow = (method: string | undefined) => {
  const m = method?.replace(/^late_/, "");
  return m ? (METHODS[m] ?? m.replaceAll("_", " ")) : "";
};
const numberOf = (key: string) => Number(key.replace(/^frc/, ""));

export function frcSeason(p: { regional: Record<string, FrcRegional>; districts: FrcDistrict[]; events: FrcEventInfo[]; lookup: TeamLookup; worlds: string | null }): WorldsSeason {
  const groups = new Map<string, WorldsGroup>();
  const seen = new Set<number>();
  const empty = { href: null, start: null, end: null, where: "", state: null, country: null, spots: null, progress: "done" as const };
  const add = (group: Omit<WorldsGroup, "teams">, t: WorldsTeam) => {
    if (!Number.isInteger(t.n) || seen.has(t.n)) return;
    seen.add(t.n);
    if (!groups.has(group.key)) groups.set(group.key, { ...group, teams: [] });
    groups.get(group.key)!.teams.push(t);
  };

  for (const d of p.districts) {
    const how = d.advancement?.cutoffs?.cmp_qualification ?? {};
    const declines = new Set(d.advancement?.cutoffs?.cmp_declines ?? []);
    const flagged = Object.entries(d.advancement?.teams ?? {}).flatMap(([k, t]) => (t.cmp ? [k] : []));
    // Some districts hold their championship as several events, and the source doesn't say which one a team was at.
    const finals = p.events.filter((e) => e.type === 2 && e.district === d.key).sort((a, b) => a.start.localeCompare(b.start));
    const only = finals.length === 1 ? finals[0] : null;
    const group = {
      ...empty,
      key: d.key,
      title: /district/i.test(d.name) ? d.name : `${d.name} District`,
      href: only && `/frc/event/${only.key}`,
      start: finals[0]?.start ?? null,
      end: finals.at(-1)?.end ?? null,
      where: only?.where ?? "",
    };
    for (const k of new Set([...Object.keys(how), ...flagged])) add(group, team(numberOf(k), p.lookup, frcHow(how[k]), declines.has(k) ? "declined" : "in"));
  }

  const events = new Map(p.events.map((e) => [e.key, e]));
  for (const [k, r] of Object.entries(p.regional)) {
    const declined = r.cmp_status === "Declined";
    if (!r.cmp && !declined) continue;
    const ev = r.qualifying_event ? events.get(r.qualifying_event) : undefined;
    const t = team(numberOf(k), p.lookup, r.qualifying_award_name ?? "", declined ? "declined" : "in");
    if (ev) {
      add({ ...empty, key: ev.key, title: ev.name, href: `/frc/event/${ev.key}`, start: ev.start, end: ev.end, where: ev.where, state: ev.state, country: ev.country }, t);
    } else if (r.cmp_status === "PreQualified") {
      add({ ...empty, key: "pre", title: "Qualified before the season" }, t);
    } else {
      // Regional teams that didn't win a spot outright are invited by points, a batch each week.
      const week = r.qualifying_pool_week;
      add({ ...empty, key: week ? `pool-${week}` : "pool", title: week ? `Regional pool, week ${week}` : "Regional pool" }, t);
    }
  }
  for (const g of groups.values()) g.teams.sort((a, b) => Number(a.status !== "in") - Number(b.status !== "in") || a.n - b.n);
  return { groups: [...groups.values()].sort(byDate), worlds: p.worlds, checked: false };
}

/* ---------- views ---------- */

/** Only the region's teams, wherever they won their spot, and the spots still open at its events. */
export function worldsIn(s: WorldsSeason, r: Region | null): WorldsSeason {
  if (!r) return s;
  const groups = s.groups.flatMap((g) => {
    if (!g.teams.length) return g.country && inRegion(r, g.state, g.country) ? [g] : [];
    const teams = g.teams.filter((t) => inRegion(r, t.state, t.country));
    // Part of an event's teams can't be counted against all of its spots.
    if (!teams.length) return [];
    // Districts and the regional pool have no country, so they're never "away".
    const away = g.country !== null && !inRegion(r, g.state, g.country);
    return [{ ...g, spots: teams.length === g.teams.length ? g.spots : null, teams, ...(away && { away }) }];
  });
  return { ...s, groups };
}

/** Teams that hold (or held) a spot. */
export const teamsIn = (groups: WorldsGroup[]): number => groups.reduce((n, g) => n + g.teams.filter((t) => t.status === "in").length, 0);

/** The countries, states and provinces on the list, by slug, for the filters. */
export function worldsRegions(s: WorldsSeason): { value: string; label: string; count: number }[] {
  const found = new Map<string, { value: string; label: string; count: number }>();
  const note = (state: string | null, country: string | null, count: number) => {
    for (const c of regionsOf(state, country)) {
      const o = found.get(c.value) ?? { ...c, count: 0 };
      o.count += count;
      found.set(c.value, o);
    }
  };
  for (const g of s.groups) {
    if (!g.teams.length) note(g.state, g.country, 0);
    for (const t of g.teams) note(t.state, t.country, t.status === "in" ? 1 : 0);
  }
  return [...found.values()].sort((a, b) => a.label.localeCompare(b.label));
}

/** A team's spot, unless it declined. */
export function worldsSpot(s: WorldsSeason, n: number): { group: WorldsGroup; team: WorldsTeam } | null {
  for (const group of s.groups) {
    const t = group.teams.find((x) => x.n === n && x.status !== "declined");
    if (t) return { group, team: t };
  }
  return null;
}

export type WorldsPage = { groups: WorldsGroup[]; /** Where the next page starts; null at the end. */ next: number | null };

/** About how many lines a page has. A big district is one group, so pages are measured by teams. */
const PAGE_LINES = 45;

/**
 * Part of the list, for loading as you scroll: spots earned (on a region's list, those won elsewhere
 * last), then spots still open.
 * `through` stretches the page to include one event, for links straight to it.
 */
export function worldsPage(s: WorldsSeason, today: string, offset = 0, through = ""): WorldsPage {
  const open = s.groups.filter((g) => g.progress === "open");
  const rest = s.groups.filter((g) => g.progress !== "open");
  const over = s.worlds !== null && s.worlds.slice(0, 10) <= today;
  // While spots are being won the latest come first, with those from no single event at the end.
  const earned = over ? rest : [...rest.filter((g) => g.start).reverse(), ...rest.filter((g) => !g.start)];
  const all = [...earned.filter((g) => !g.away), ...earned.filter((g) => g.away), ...open];
  const target = all.findIndex((g) => g.key === through);
  let end = offset;
  for (let lines = 0; end < all.length && (lines < PAGE_LINES || end <= target); end++) lines += 1 + all[end].teams.length;
  return { groups: all.slice(offset, end), next: end < all.length ? end : null };
}

/** Every team that earned a spot, except those known to have declined. */
export const worldsTeams = (s: WorldsSeason): number[] => [...new Set(s.groups.flatMap((g) => g.teams.filter((t) => t.status !== "declined").map((t) => t.n)))].sort((a, b) => a - b);
