import { ImageResponse } from "next/og";
import { after, type NextRequest } from "next/server";
import type { ReactNode } from "react";
import { allianceAward } from "@/lib/event/awards";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import { isScored, matchTitle } from "@/lib/event/match-card";
import { nameWithYear } from "@/lib/event/seo";
import type { NEvent, NMatch } from "@/lib/event/types";
import { dateRange, fmt } from "@/lib/format";
import { isSettled } from "@/lib/ftc-life";
import { drawable } from "@/lib/og-text";
import { currentSeasons } from "@/lib/seasons";
import { parseTeams } from "@/lib/teams/history-types";
import { wltText } from "@/lib/teams/record";
import { teamRecap, type Recap } from "@/lib/teams/recap";
import { teamSummary } from "@/lib/teams/summary";
import type { TeamSummary } from "@/lib/teams/summary-types";

/**
 * Images for link previews (Discord, Chief Delphi...):
 *   /og/site
 *   /og/team/frc/4270?season=2026
 *   /og/event/frc/2026hiho, /og/event/ftc/2025/USHICMP
 *   /og/compare/ftc?season=2025&teams=1,2,3
 *   /og/recap/ftc/22536?season=2026
 *   /og/match/frc/2026hiho/qm6?score=292-132, /og/match/ftc/2026/USHICMP/18
 */
type Program = "frc" | "ftc";

/** Apps give up on slow previews, so after this long the card is drawn with just the name or number. */
const DEADLINE_MS = 4000;
/** A recap is also shown on its own page, where waiting beats an empty card. */
const RECAP_DEADLINE_MS = 20_000;

const FRESH = "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400";
/** For past seasons and old events, whose images don't change. A new deployment clears them. */
const SETTLED = "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000";
/** Drawn without its data. */
const PARTIAL = "public, max-age=0, s-maxage=30";

const ACCENT = { frc: "#38bdf8", ftc: "#fb923c" };
const GRAY = "#a3a3a3";

/** The data, or null if it's slow or fails. Slow data still finishes loading, so the next preview has it. */
async function inTime<T>(p: Promise<T>, ms = DEADLINE_MS): Promise<T | null> {
  const safe = p.catch(() => null);
  after(() => safe);
  return Promise.race([safe, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

function clip(text: string, max: number): string {
  const s = drawable(text);
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

function Frame({ program, tag, children }: { program?: Program; tag?: string; children: ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0b0d12", color: "#f5f5f5", padding: "44px 64px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 34 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <svg width="52" height="52" viewBox="5 5 53 53" fill="none" strokeLinecap="round">
            <path d="M42.5 42.5 53 53" stroke="#38bdf8" strokeWidth="8" />
            <circle cx="28" cy="28" r="19" stroke="#fff" strokeWidth="5.5" />
            <path d="M20 35v-6M28 35V24M36 35V19" stroke="#38bdf8" strokeWidth="5" />
          </svg>
          <div style={{ display: "flex", marginLeft: 16, fontSize: 40 }}>AllianceScope</div>
        </div>
        {tag && <div style={{ display: "flex", color: program ? ACCENT[program] : GRAY }}>{tag}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, justifyContent: "center" }}>{children}</div>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", background: "#181b22", borderRadius: 20, padding: "22px 32px", marginRight: 24 }}>
      <div style={{ display: "flex", fontSize: 28, color: GRAY }}>{label}</div>
      <div style={{ display: "flex", fontSize: 60 }}>{value}</div>
      {sub && <div style={{ display: "flex", fontSize: 26, color: GRAY }}>{sub}</div>}
    </div>
  );
}

const rankText = (s: NonNullable<TeamSummary["stat"]>) => (s.rank ? `#${s.rank}${s.count ? ` of ${s.count}` : ""}` : undefined);

function TeamImage({ program, number, t }: { program: Program; number: number; t: TeamSummary | null }) {
  const P = program.toUpperCase();
  return (
    <Frame program={program} tag={t ? `${P} ${t.seasonLabel}` : P}>
      <div style={{ display: "flex", fontSize: 44, color: ACCENT[program] }}>Team {number}</div>
      {t && <div style={{ display: "flex", fontSize: t.name.length > 24 ? 64 : 92, lineHeight: 1.1 }}>{clip(t.name, 60)}</div>}
      {t && <div style={{ display: "flex", fontSize: 34, color: GRAY, marginTop: 10 }}>{clip(t.place, 60)}</div>}
      {t && (t.record || t.stat) && (
        <div style={{ display: "flex", marginTop: 36 }}>
          {t.record && <Tile label="Record (W-L-T)" value={wltText(t.record)} />}
          {t.stat && <Tile label={t.stat.label} value={fmt(t.stat.value)} sub={rankText(t.stat)} />}
        </div>
      )}
    </Frame>
  );
}

function EventImage({ program, id, ev }: { program: Program; id: string; ev: NEvent | null }) {
  const P = program.toUpperCase();
  if (!ev) {
    return (
      <Frame program={program} tag={P}>
        <div style={{ display: "flex", fontSize: 80 }}>{P} event {id}</div>
      </Frame>
    );
  }
  const winners = ev.awards.filter((a) => allianceAward(a.name) === "winner").flatMap((a) => a.recipients.flatMap((r) => (r.team ? [r.team] : [])));
  const unique = [...new Set(winners)];
  return (
    <Frame program={program} tag={`${P} ${ev.seasonLabel}`}>
      <div style={{ display: "flex", fontSize: 36, color: ACCENT[program] }}>
        {ev.kind.label}
        {ev.week ? ` · ${ev.week}` : ""}
      </div>
      <div style={{ display: "flex", fontSize: ev.name.length > 24 ? 56 : 80, lineHeight: 1.12, marginTop: 6 }}>{clip(ev.name, 70) || `${P} event ${id}`}</div>
      <div style={{ display: "flex", fontSize: 34, color: GRAY, marginTop: 14 }}>{dateRange(ev.start, ev.end)}</div>
      {ev.location && <div style={{ display: "flex", fontSize: 30, color: GRAY, marginTop: 4 }}>{clip(ev.location, 70)}</div>}
      <div style={{ display: "flex", marginTop: 30 }}>
        {ev.teams.length > 0 && <Tile label="Teams" value={String(ev.teams.length)} />}
        {unique.length > 0 && unique.length <= 5 && <Tile label="Winners" value={unique.join(" · ")} />}
      </div>
    </Frame>
  );
}

function CompareImage({ program, teams }: { program: Program; teams: { number: number; t: TeamSummary | null }[] }) {
  const P = program.toUpperCase();
  const t0 = teams.find((x) => x.t)?.t;
  const label = teams.find((x) => x.t?.stat)?.t?.stat?.label;
  return (
    <Frame program={program} tag={t0 ? `${P} ${t0.seasonLabel}` : P}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: GRAY, marginBottom: 8 }}>
        <div style={{ display: "flex" }}>Compare teams</div>
        {label && <div style={{ display: "flex" }}>{label}</div>}
      </div>
      {teams.map(({ number, t }) => (
        <div key={number} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #262a33", padding: "12px 0", fontSize: 44 }}>
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", color: ACCENT[program], width: 170 }}>{number}</div>
            <div style={{ display: "flex" }}>{t ? clip(t.name, 26) : ""}</div>
          </div>
          <div style={{ display: "flex" }}>{t?.stat ? fmt(t.stat.value) : "–"}</div>
        </div>
      ))}
    </Frame>
  );
}

function RecapImage({ program, number, r }: { program: Program; number: number; r: Recap | null }) {
  const P = program.toUpperCase();
  if (!r) {
    return (
      <Frame program={program} tag={P}>
        <div style={{ display: "flex", fontSize: 80 }}>Team {number} season recap</div>
      </Frame>
    );
  }
  const { team: t, growth: g } = r;
  const shown = r.awards.slice(0, 3).map((a) => clip(a.replace(/ Award( sponsored by .*?)?(?= ×|$)/i, ""), 28));
  const more = r.awards.length - shown.length;
  return (
    <Frame program={program} tag={`${P} ${t.seasonLabel} ${r.ongoing ? "so far" : "recap"}`}>
      <div style={{ display: "flex", alignItems: "center", fontSize: t.name.length > 22 ? 44 : 56, lineHeight: 1.1, marginTop: 12 }}>
        <div style={{ display: "flex", color: ACCENT[program], marginRight: 22 }}>{number}</div>
        <div style={{ display: "flex" }}>{clip(t.name, 36)}</div>
      </div>
      <div style={{ display: "flex", marginTop: 18 }}>
        {t.record && <Tile label="Record (W-L-T)" value={wltText(t.record)} sub={`${r.events} ${r.events === 1 ? "event" : "events"}`} />}
        {t.stat && <Tile label={t.stat.label} value={fmt(t.stat.value)} sub={rankText(t.stat)} />}
        {g && <Tile label={program === "frc" ? r.ongoing ? "EPA, start to now" : "EPA, start to end" : "npOPR, first to latest event"} value={`${fmt(g.from)} → ${fmt(g.to)}`} sub={`${g.to >= g.from ? "+" : "−"}${fmt(Math.abs(g.to - g.from))}`} />}
      </div>
      {r.best && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 18 }}>
          <div style={{ display: "flex", fontSize: 24, color: GRAY }}>Best event</div>
          <div style={{ display: "flex", fontSize: 32 }}>{clip(r.best.name, 60)}</div>
          <div style={{ display: "flex", fontSize: 28, color: ACCENT[program] }}>{r.best.result}</div>
        </div>
      )}
      {shown.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 12 }}>
          <div style={{ display: "flex", fontSize: 24, color: GRAY }}>Awards</div>
          <div style={{ display: "flex", fontSize: 26 }}>
            {shown.join(" · ")}
            {more > 0 ? ` · +${more} more` : ""}
          </div>
        </div>
      )}
    </Frame>
  );
}

const SIDES = {
  red: { name: "Red", text: "#fca5a5", background: "#2a1216", border: "#7f1d1d" },
  blue: { name: "Blue", text: "#7dd3fc", background: "#0f1f33", border: "#1e4a7a" },
};

function MatchSide({ ev, m, color }: { ev: NEvent; m: NMatch; color: "red" | "blue" }) {
  const c = SIDES[color];
  const [own, other] = color === "red" ? [m.redScore, m.blueScore] : [m.blueScore, m.redScore];
  const won = own !== null && other !== null && own > other;
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 524, background: c.background, border: `4px solid ${won ? "#fcd34d" : c.border}`, borderRadius: 24, padding: "20px 28px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: own === null ? 48 : 112 }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 32, color: c.text }}>
          {c.name}
          {won && <div style={{ display: "flex", fontSize: 28, color: "#fcd34d" }}>Winner</div>}
        </div>
        {own !== null && <div style={{ display: "flex", fontSize: 104, lineHeight: 1 }}>{own}</div>}
      </div>
      {m[color].map((team) => (
        <div key={team} style={{ display: "flex", alignItems: "center", marginTop: m[color].length > 3 ? 2 : 12, fontSize: 36 }}>
          <div style={{ display: "flex", width: 130 }}>{team}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#d4d4d4" }}>{clip(names.get(team) ?? "", 22)}</div>
        </div>
      ))}
    </div>
  );
}

function MatchImage({ program, id, found }: { program: Program; id: string; found: { ev: NEvent; m: NMatch } | null }) {
  const P = program.toUpperCase();
  if (!found) {
    return (
      <Frame program={program} tag={P}>
        <div style={{ display: "flex", fontSize: 80 }}>{P} match</div>
        <div style={{ display: "flex", fontSize: 40, color: GRAY }}>{id}</div>
      </Frame>
    );
  }
  const { ev, m } = found;
  return (
    <Frame program={program} tag={`${P} ${ev.seasonLabel}`}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 48 }}>
        <div style={{ display: "flex" }}>{matchTitle(m)}</div>
        {/* A tied playoff match still has a winner, picked by tiebreakers that this data leaves out. */}
        {m.level === "qual" && isScored(m) && m.redScore === m.blueScore && <div style={{ display: "flex", fontSize: 36, color: "#fcd34d" }}>Tie</div>}
      </div>
      <div style={{ display: "flex", fontSize: 30, color: GRAY, marginBottom: 22 }}>{clip(nameWithYear(ev), 66) || id}</div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <MatchSide ev={ev} m={m} color="red" />
        <MatchSide ev={ev} m={m} color="blue" />
      </div>
    </Frame>
  );
}

function SiteImage() {
  return (
    <Frame tag="FRC + FTC">
      <div style={{ display: "flex", fontSize: 80, lineHeight: 1.1 }}>FRC & FTC stats, one place.</div>
      <div style={{ display: "flex", fontSize: 38, color: GRAY, marginTop: 24 }}>Rankings, results, OPR and EPA for every team and event.</div>
    </Frame>
  );
}

export async function GET(req: NextRequest, ctx: RouteContext<"/og/[...path]">) {
  const [kind, program, ...rest] = (await ctx.params).path;
  const sp = req.nextUrl.searchParams;
  const asked = sp.get("season");
  const season = asked && /^\d{4}$/.test(asked) ? Number(asked) : undefined;
  const bad = () => new Response("Not found", { status: 404 });

  let image: ReactNode;
  let complete = true;
  // Only with every part there: a source that was down for a moment shouldn't leave a gap for weeks.
  let settled = false;
  const past = season !== undefined && (program === "frc" || program === "ftc") && season < (await currentSeasons())[program];
  const full = (t: TeamSummary | null) => Boolean(t?.record && t.stat);
  if (kind === "site") {
    image = <SiteImage />;
    settled = true;
  }
  else if (program !== "frc" && program !== "ftc") return bad();
  else if (kind === "team") {
    const number = Number(rest[0]);
    if (!Number.isInteger(number) || number <= 0 || number >= 1_000_000) return bad();
    const t = await inTime(teamSummary(program, number, season));
    complete = t !== null;
    settled = past && full(t);
    image = <TeamImage program={program} number={number} t={t} />;
  } else if (kind === "recap") {
    const number = Number(rest[0]);
    if (!Number.isInteger(number) || number <= 0 || number >= 1_000_000 || !season) return bad();
    const r = await inTime(teamRecap(program, number, season), RECAP_DEADLINE_MS);
    complete = r !== null;
    settled = past && r !== null && full(r.team) && r.growth !== null;
    image = <RecapImage program={program} number={number} r={r} />;
  } else if (kind === "event") {
    const id = (program === "frc" ? rest[0] : rest[1]) ?? "";
    const ok = program === "frc" ? /^\d{4}[a-z0-9]{1,20}$/.test(id) : /^\d{4}$/.test(rest[0]) && /^[A-Z0-9]{1,30}$/.test(id);
    if (!ok) return bad();
    const ev = await inTime(program === "frc" ? loadFrcEvent(id) : loadFtcEvent(Number(rest[0]), id));
    complete = ev !== null;
    settled = ev !== null && isSettled(ev.end, Date.now()) && !ev.notes.length && ev.teams.length > 0 && ev.awards.length > 0;
    image = <EventImage program={program} id={id} ev={ev} />;
  } else if (kind === "match") {
    const event = rest.slice(0, -1).join("/");
    const slug = rest.at(-1) ?? "";
    const ok = program === "frc" ? /^\d{4}[a-z0-9]{1,20}$/.test(event) && /^[a-z]{1,2}\d+(m\d+)?$/.test(slug) : /^\d{4}\/[A-Z0-9]{1,30}$/.test(event) && /^\d{1,9}$/.test(slug);
    if (!ok) return bad();
    const ev = await inTime(program === "frc" ? loadFrcEvent(event) : loadFtcEvent(Number(rest[0]), rest[1]));
    const m = ev?.matches.find((x) => x.slug === slug);
    if (ev && (!m || !m.red.length || !m.blue.length)) return bad();
    // A page can be a moment ahead of the scores saved here. Its picture is then drawn again soon.
    const asked = sp.get("score");
    complete = Boolean(m) && (!asked || asked === `${m?.redScore}-${m?.blueScore}`);
    settled = complete && Boolean(asked) && Boolean(ev?.teams.length);
    image = <MatchImage program={program} id={`${event} ${slug}`} found={ev && m ? { ev, m } : null} />;
  } else if (kind === "compare") {
    const numbers = parseTeams(sp.get("teams"));
    if (!numbers.length) return bad();
    const found = await Promise.all(numbers.map((n) => inTime(teamSummary(program, n, season))));
    complete = found.every((t) => t !== null);
    settled = past && found.every(full);
    image = <CompareImage program={program} teams={numbers.map((number, i) => ({ number, t: found[i] }))} />;
  } else return bad();

  return new ImageResponse(image as React.ReactElement, {
    width: 1200,
    height: 630,
    headers: { "Cache-Control": !complete ? PARTIAL : settled ? SETTLED : FRESH },
  });
}
