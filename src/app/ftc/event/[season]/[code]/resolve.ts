import "server-only";
import { loadFtcEvent } from "@/lib/event/ftc";

export function resolveEvent({ season, code }: { season: string; code: string }) {
  const s = Number(season);
  const c = decodeURIComponent(code).toUpperCase();
  return Number.isInteger(s) && /^[A-Z0-9]+$/.test(c) ? loadFtcEvent(s, c) : Promise.resolve(null);
}

export const fallbackTitle = ({ season, code }: { season: string; code: string }) => `FTC ${code} (${season})`;
