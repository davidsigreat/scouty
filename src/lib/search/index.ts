import "server-only";
import { frcEventKind, ftcEventKind } from "@/lib/events/kind";
import { place } from "@/lib/format";
import { ftcEvents } from "@/lib/ftc-first";
import { ftcSearchTeams } from "@/lib/ftcscout";
import { currentSeasons, FTC_FIRST_SEASON, ftcSeasonLabel } from "@/lib/seasons";
import { tbaEvents, tbaSearchIndex } from "@/lib/tba";
import type { Hit, HitPage, SearchList } from "./types";

const PAGE = 20;

/** Most FTC seasons to read for one page: each is a separate, large list. */
const SEASONS_PER_PAGE = 2;

/** Event codes: exact, or a prefix of at least 3 characters ("ushi" finds every USHI… event). */
const codeMatch = (code: string, needle: string) =>
  code === needle || (needle.length >= 3 && !needle.includes(" ") && code.startsWith(needle));

function slicePage<T>(all: T[], cursor: string | null): { items: T[]; next: string | null } {
  const at = Math.max(0, Math.floor(Number(cursor)) || 0);
  return { items: all.slice(at, at + PAGE), next: at + PAGE < all.length ? String(at + PAGE) : null };
}

async function frcTeams(needle: string, cursor: string | null): Promise<HitPage> {
  const { teams } = await tbaSearchIndex();
  const { items, next } = slicePage(teams.filter((t) => t.nickname?.toLowerCase().includes(needle)), cursor);
  return {
    hits: items.map((t) => {
      const n = t.key.replace("frc", "");
      return { program: "frc", href: `/frc/team/${n}`, team: Number(n), title: `${n} · ${t.nickname}` };
    }),
    next,
  };
}

async function ftcTeams(needle: string, cursor: string | null): Promise<HitPage> {
  const { items, next } = slicePage(await ftcSearchTeams(needle), cursor);
  return {
    hits: items.map((t) => ({
      program: "ftc",
      href: `/ftc/team/${t.number}`,
      team: t.number,
      title: `${t.number} · ${t.name}`,
      sub: place(t.city, t.state, t.country),
    })),
    next,
  };
}

async function frcEvents(needle: string, cursor: string | null): Promise<HitPage> {
  const { events } = await tbaSearchIndex();
  const matches = events
    // Match the name, the full key ("2026hiho") or the code without the year ("hiho").
    .filter((e) => e.name.toLowerCase().includes(needle) || e.key === needle || codeMatch(e.key.slice(4), needle))
    .sort((a, b) => Number(b.key.slice(4) === needle) - Number(a.key.slice(4) === needle) || b.key.localeCompare(a.key));
  const { items, next } = slicePage(matches, cursor);

  // The search index has only names, so get each event's type and place from its year's list. If a
  // year fails to load, its events still show, without the type.
  const years = [...new Set(items.map((e) => Number(e.key.slice(0, 4))))];
  const lists = await Promise.all(years.map((y) => tbaEvents(y).catch(() => [])));
  const details = new Map(lists.flat().map((e) => [e.key, e]));
  return {
    hits: items.map((e) => {
      const d = details.get(e.key);
      return {
        program: "frc",
        href: `/frc/event/${e.key}`,
        title: e.name,
        kind: d && frcEventKind(d.event_type),
        sub: [e.key.slice(0, 4), e.key.slice(4), d && place(d.city, d.state_prov, d.country)].filter(Boolean).join(" · "),
      };
    }),
    next,
  };
}

/** Newest season first. The cursor is "season:offset", so older seasons load only when reached. */
async function ftcEventHits(needle: string, cursor: string | null): Promise<HitPage> {
  const latest = (await currentSeasons()).ftc;
  const [s, o] = (cursor ?? "").split(":").map((x) => Math.floor(Number(x)));
  let season = s >= FTC_FIRST_SEASON && s <= latest ? s : latest;
  let offset = o > 0 ? o : 0;

  const hits: Hit[] = [];
  for (let read = 0; read < SEASONS_PER_PAGE && season >= FTC_FIRST_SEASON && hits.length < PAGE; read++) {
    const matches = (await ftcEvents(season))
      .filter((e) => e.name.toLowerCase().includes(needle) || codeMatch(e.code.toLowerCase(), needle))
      .sort((a, b) => Number(b.code.toLowerCase() === needle) - Number(a.code.toLowerCase() === needle));
    const part = matches.slice(offset, offset + PAGE - hits.length);
    hits.push(
      ...part.map(
        (e): Hit => ({
          program: "ftc",
          href: `/ftc/event/${e.season}/${e.code}`,
          title: e.name,
          kind: ftcEventKind(e.type, e.name),
          sub: [ftcSeasonLabel(e.season), e.code, place(e.city, e.state, e.country)].filter(Boolean).join(" · "),
        }),
      ),
    );
    offset += part.length;
    if (offset >= matches.length) {
      season--;
      offset = 0;
    }
  }
  return { hits, next: season >= FTC_FIRST_SEASON ? `${season}:${offset}` : null };
}

/** One page of a search list. Throws if its source is down. */
export function searchPage(list: SearchList, q: string, cursor: string | null = null): Promise<HitPage> {
  const needle = q.trim().toLowerCase();
  switch (list) {
    case "frc-teams":
      return frcTeams(needle, cursor);
    case "ftc-teams":
      return ftcTeams(needle, cursor);
    case "frc-events":
      return frcEvents(needle, cursor);
    case "ftc-events":
      return ftcEventHits(needle, cursor);
  }
}
