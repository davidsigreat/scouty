"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { TeamId } from "@/lib/team-id";

type Program = "frc" | "ftc";
/** A season as its first year, or as shown: 2026, "2026–27". */
type Season = number | string;

/** One request per season serves every star on the page. */
type Entry = { teams: Set<number> | null; at: number; busy: boolean; listeners: Set<() => void> };
const entries = new Map<string, Entry>();
/** New spots are won during a season, so a tab left open asks again. */
const FRESH_MS = 10 * 60_000;

function entryOf(key: string): Entry {
  let e = entries.get(key);
  if (!e) entries.set(key, (e = { teams: null, at: 0, busy: false, listeners: new Set() }));
  return e;
}

function load(key: string) {
  const e = entryOf(key);
  if (e.busy || Date.now() - e.at < FRESH_MS) return;
  e.busy = true;
  const [program, season] = key.split(":");
  fetch(`/api/worlds/teams?program=${program}&season=${season}`)
    .then((r) => (r.ok ? (r.json() as Promise<number[]>) : null))
    .catch(() => null) // the page works without stars
    .then((teams) => {
      if (teams) e.teams = new Set(teams);
      e.at = Date.now();
      e.busy = false;
      e.listeners.forEach((fn) => fn());
    });
}

/** The teams with a Worlds spot that season, or null until known. */
function useWorldsTeams(program: Program, season: Season): Set<number> | null {
  const key = `${program}:${parseInt(String(season), 10)}`;
  const subscribe = useCallback(
    (fn: () => void) => {
      const { listeners } = entryOf(key);
      listeners.add(fn);
      load(key);
      return () => void listeners.delete(fn);
    },
    [key],
  );
  return useSyncExternalStore(subscribe, () => entryOf(key).teams, () => null);
}

const LABEL = "Earned a spot at Worlds this season";

/** A gold star before a team that earned a Worlds spot that season. Extra robots ("4414B") don't get one. */
export function WorldsStar({ program, season, team, className = "" }: { program: Program; season: Season; team: TeamId; className?: string }) {
  const teams = useWorldsTeams(program, season);
  if (typeof team !== "number" || !teams?.has(team)) return null;
  return (
    <span role="img" aria-label={LABEL} title={LABEL} className={`mr-1 text-amber-400 ${className}`}>
      ★
    </span>
  );
}

/** What the star means, if any of these teams has one. */
export function WorldsStarKey({ program, season, teams, className = "" }: { program: Program; season: Season; teams: TeamId[]; className?: string }) {
  const known = useWorldsTeams(program, season);
  if (!known || !teams.some((t) => typeof t === "number" && known.has(t))) return null;
  return (
    <p className={`text-xs text-neutral-400 ${className}`}>
      <span aria-hidden className="text-amber-400">
        ★
      </span>{" "}
      Earned a Worlds spot this season
    </p>
  );
}
