import "server-only";
import { cacheLife } from "next/cache";
import { backOff, requestText, RETRY_MS, UpstreamError } from "./http";
import { MEMORY_LIFE } from "./ftc-life";
import { ftcAllianceScoreType, ftcSeasonTypeSuffix } from "./seasons";

/**
 * FTCScout (https://ftcscout.org) — free, no key. Used for what FIRST doesn't have: OPR, world
 * rankings and lists sorted across a whole season. Everything else comes from FIRST (see ftc-first.ts).
 * Its terms ask for ~1-2 requests/s: http.ts paces requests, and everything here is cached.
 */
const GQL = "https://api.ftcscout.org/graphql";

/**
 * Timeouts for one team or a few events. FTCScout answers those in about half a second (1.4 s at most
 * in 40 tries), or sometimes never, so this gives up early and asks once more.
 */
export const QUICK = [6000, 9000];

/** `timeouts`: how long each try may take. With more than one, it asks again after a timeout. */
export async function gql<T>(query: string, variables: Record<string, unknown>, timeouts: number[] = [15_000]): Promise<T> {
  const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }) };
  const ask = async () => {
    for (let i = 0; ; i++) {
      try {
        return await requestText("FTCScout", GQL, init, timeouts[i]);
      } catch (e) {
        if (!(e instanceof UpstreamError) || e.status !== 0 || i === timeouts.length - 1) throw e;
      }
    }
  };
  for (let attempt = 0; ; attempt++) {
    const { res, text } = await ask();
    if (!res.ok) throw new UpstreamError("FTCScout", res.status, `HTTP ${res.status}`);
    const body = JSON.parse(text) as { data?: T; errors?: { message: string }[] };
    if (!body.errors?.length) return body.data as T;
    const { message } = body.errors[0];
    // Its database is out of connections, which passes quickly.
    if (attempt || !message.includes("too many clients")) throw new UpstreamError("FTCScout", 200, message);
    await backOff("FTCScout", RETRY_MS);
  }
}

/** This season's bonus ranking point fields on an alliance score ("movementRp", ...); empty before 2025. */
export async function ftcRpFields(season: number): Promise<string[]> {
  "use cache: remote";
  cacheLife("days");
  const data = await gql<{ __type: { fields: { name: string }[] } | null }>(
    `query($n: String!) { __type(name: $n) { fields { name } } }`,
    { n: ftcAllianceScoreType(season) },
  );
  return (data.__type?.fields ?? []).map((f) => f.name).filter((n) => /Rp$/.test(n));
}

export type FtcOpr = { team: number; npopr: number; auto: number; teleop: number };
type OprBatch = { codes: string[]; result: Promise<Record<string, { teams: { teamNumber: number; stats: { opr?: { totalPointsNp: number; autoPoints: number; dcPoints: number } | null } | null }[] } | null>> };
/** Events per request: without matches, FTCScout answers this many in about a second. */
const OPR_BATCH = 10;
const oprBatches = new Map<number, OprBatch>();

/** Every team's OPRs at an event. Events asked for within a moment of each other (a team's page) share a request. Not cached here. */
export async function ftcEventOprs(season: number, code: string): Promise<FtcOpr[]> {
  let batch = oprBatches.get(season);
  if (!batch || (batch.codes.length >= OPR_BATCH && !batch.codes.includes(code))) {
    const codes: string[] = [];
    const created: OprBatch = {
      codes,
      result: new Promise((r) => setTimeout(r, 50)).then(() => {
        if (oprBatches.get(season) === created) oprBatches.delete(season);
        const fields = `teams { teamNumber stats { ... on TeamEventStats${season}${ftcSeasonTypeSuffix(season)} { opr { totalPointsNp autoPoints dcPoints } } } }`;
        return gql(
          `query($s: Int!, ${codes.map((_, i) => `$c${i}: String!`).join(", ")}) {
            ${codes.map((_, i) => `e${i}: eventByCode(season: $s, code: $c${i}) { ${fields} }`).join("\n")}
          }`,
          { s: season, ...Object.fromEntries(codes.map((c, i) => [`c${i}`, c])) },
          QUICK,
        );
      }),
    };
    batch = created;
    oprBatches.set(season, batch);
  }
  if (!batch.codes.includes(code)) batch.codes.push(code);
  const at = batch.codes.indexOf(code);
  return ((await batch.result)[`e${at}`]?.teams ?? []).flatMap(({ teamNumber: team, stats }) =>
    stats?.opr ? [{ team, npopr: stats.opr.totalPointsNp, auto: stats.opr.autoPoints, teleop: stats.opr.dcPoints }] : [],
  );
}

export type FtcTeamSummary = { number: number; name: string; city: string | null; state: string | null; country: string | null; /** Seasons it played in, oldest first. */ seasons: number[] };

/** Every FTC team, one tab-separated line each: JSON for ~26,000 teams is over the cache's 2 MB limit. */
async function ftcTeamLines(): Promise<string> {
  "use cache: remote";
  // One large request, for the names of teams from every season. New teams can wait a few days.
  cacheLife({ stale: 5 * 60, revalidate: 3 * 86_400, expire: 60 * 86_400 });
  const { teamsSearch } = await gql<{ teamsSearch: { number: number; name: string; activeSeasons: number[]; location: Record<"city" | "state" | "country", string | null> }[] }>(
    "{ teamsSearch(limit: 100000) { number name activeSeasons location { city state country } } }",
    {},
    [60_000],
  );
  const clean = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  return teamsSearch.map((t) => [t.number, clean(t.name), clean(t.location.city), clean(t.location.state), clean(t.location.country), [...new Set(t.activeSeasons)].sort((a, b) => a - b).map((s) => s - 2000).join(" ")].join("\t")).join("\n");
}

async function memoryTeamLines(): Promise<string> {
  "use cache";
  cacheLife(MEMORY_LIFE);
  return ftcTeamLines();
}

let parsed: { lines: string; teams: FtcTeamSummary[] } | null = null;

/** Every FTC team. Searching this list saves a request and a cache entry per search. */
export async function ftcAllTeams(): Promise<FtcTeamSummary[]> {
  const lines = await memoryTeamLines();
  if (parsed?.lines !== lines) {
    const teams = lines.split("\n").map((l) => {
      const [number, name, city, state, country, seasons] = l.split("\t");
      return { number: Number(number), name, city: city || null, state: state || null, country: country || null, seasons: seasons ? seasons.split(" ").map((s) => 2000 + Number(s)) : [] };
    });
    parsed = { lines, teams };
  }
  return parsed.teams;
}

export async function ftcTeamBasic(number: number): Promise<FtcTeamSummary | null> {
  return (await ftcAllTeams()).find((t) => t.number === number) ?? null;
}

/** Teams whose name contains `text`, names that start with it first. */
export async function ftcSearchTeams(text: string): Promise<FtcTeamSummary[]> {
  const needle = text.toLowerCase();
  const found = (await ftcAllTeams()).flatMap((team) => {
    const at = team.name.toLowerCase().indexOf(needle);
    return at < 0 ? [] : [{ team, starts: at === 0 }];
  });
  return found.sort((a, b) => Number(b.starts) - Number(a.starts)).map((f) => f.team);
}
