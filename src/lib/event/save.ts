import "server-only";
import { cacheLife, io } from "next/cache";
import { LIST_LIFE, savesPages, seasonLife } from "@/lib/ftc-life";
import type { NEvent } from "./types";

async function worthSaving(end: string): Promise<boolean> {
  "use cache"; // the clock can't be read while a page is being saved, except in here
  const saves = savesPages(end, Date.now());
  // A saved page lasts no longer than this answer does, so "yes" is kept as long as a past season.
  cacheLife(saves ? seasonLife(true) : LIST_LIFE);
  return saves;
}

/**
 * Await this before rendering part of an event's page. Next.js saves event pages after their first
 * visit; for an event that isn't worth saving, or doesn't exist, this leaves the part out of the
 * saved copy, so it's rendered on each visit instead.
 */
export async function saveOnlyIfWorthIt(ev: NEvent | null): Promise<void> {
  if (!ev || !(await worthSaving(ev.end))) await io();
}
