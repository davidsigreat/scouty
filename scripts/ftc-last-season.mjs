/**
 * Saves how strong each FTC team finished a season, which the next season's EPA starts from.
 * Run it once a year, after the season's last official events: node scripts/ftc-last-season.mjs 2026
 */
import { readFile, writeFile } from "node:fs/promises";
import { leadOver, rateSeason } from "../src/lib/ftc-epa/rate.ts";
import { weekMatches, weekQuery, weeksOf } from "../src/lib/ftc-epa/weeks.ts";

const FILE = new URL("../src/lib/ftc-epa/last-season.json", import.meta.url);
const HEADERS = { "Content-Type": "application/json", "User-Agent": "AllianceScope/0.1 (FRC & FTC stats hub; +https://alliancescope.app/privacy)" };
// The same events that count toward a season record: see isOfficialFtc.
const UNOFFICIAL = new Set(["Scrimmage", "OffSeason", "PracticeDay", "DemoExhibition", "Workshop", "Kickoff", "VolunteerSignup"]);
const official = (e) => !UNOFFICIAL.has(e.type) && !(e.type === "NonAdvancement" && /scrimmage/i.test(e.name));

const season = Number(process.argv[2]);
if (!(season >= 2022)) throw new Error("Which season? For example: node scripts/ftc-last-season.mjs 2026");

// FTCScout asks for no more than 1-2 requests a second.
const wait = () => new Promise((r) => setTimeout(r, 1000));
async function gql(query) {
  await wait();
  const res = await fetch("https://api.ftcscout.org/graphql", { method: "POST", headers: HEADERS, body: JSON.stringify({ query }) });
  const body = await res.json();
  if (body.errors) throw new Error(body.errors[0].message);
  return body.data;
}

const { __type } = await gql(`{ __type(name: "MatchScores${season}Alliance") { fields { name } } }`);
const rp = __type.fields.map((f) => f.name).filter((n) => /Rp$/.test(n));
const events = await (await fetch(`https://api.ftcscout.org/rest/v1/events/search/${season}`, { headers: HEADERS })).json();

const matches = [];
for (const week of weeksOf(events.filter((e) => e.hasMatches && !e.remote && official(e)))) {
  const found = weekMatches(await gql(weekQuery(season, String(season), rp, week)), rp, official);
  console.log(week.from, found.length, "matches");
  matches.push(...found);
}

const before = await readFile(FILE, "utf8").then(JSON.parse, () => null);
const { teams, average } = rateSeason(matches, (t) => (before?.season === season - 1 ? before.leads[t] : undefined));
const leads = Object.fromEntries([...teams].map(([team, r]) => [team, leadOver(r.v[0], average[0])]));
await writeFile(FILE, `${JSON.stringify({ season, leads })}\n`);
console.log(`Saved ${teams.size} teams from ${matches.length} matches.`);
