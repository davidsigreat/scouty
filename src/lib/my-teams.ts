"use client";

import { useSyncExternalStore } from "react";

/** Starred teams, saved only in this browser, oldest star first. */
export type Starred = { program: "frc" | "ftc"; number: number };

/** "scouty" is the old app name. Saved data uses it in every "scouty:" key, so renaming them would lose it. */
const KEY = "scouty:my-teams";
/** Keeps the home page quick: each team is a few lookups. */
export const MAX_STARRED = 10;

const NONE: Starred[] = [];
let raw: string | null = null;
let list: Starred[] = NONE;
const listeners = new Set<() => void>();

function parse(text: string | null): Starred[] {
  try {
    const items: unknown = JSON.parse(text ?? "[]");
    if (!Array.isArray(items)) return NONE;
    const ok = items.flatMap((x): Starred[] => {
      const m = /^(frc|ftc):([1-9]\d{0,5})$/.exec(String(x));
      return m ? [{ program: m[1] as Starred["program"], number: Number(m[2]) }] : [];
    });
    return ok.slice(0, MAX_STARRED);
  } catch {
    return NONE;
  }
}

function read(): Starred[] {
  try {
    const now = localStorage.getItem(KEY);
    if (now !== raw) {
      raw = now;
      list = parse(now);
    }
  } catch {} // storage is blocked: keep what this page has
  return list;
}

function subscribe(fn: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) fn();
  };
  listeners.add(fn);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export const sameTeam = (a: Starred, b: Starred) => a.program === b.program && a.number === b.number;

/** Stars or unstars a team. Returns false when the list is full. */
export function toggleStar(team: Starred): boolean {
  const cur = read();
  const has = cur.some((t) => sameTeam(t, team));
  if (!has && cur.length >= MAX_STARRED) return false;
  list = has ? cur.filter((t) => !sameTeam(t, team)) : [...cur, team];
  try {
    const text = JSON.stringify(list.map((t) => `${t.program}:${t.number}`));
    localStorage.setItem(KEY, text);
    raw = text;
  } catch {}
  listeners.forEach((fn) => fn());
  return true;
}

/** The starred teams, or null while the page is still loading (the server can't know them). */
export function useStarred(): Starred[] | null {
  return useSyncExternalStore<Starred[] | null>(subscribe, read, () => null);
}
