import "server-only";
import { loadFrcEvent } from "@/lib/event/frc";
import { loadFtcEvent } from "@/lib/event/ftc";
import type { Program } from "@/lib/events/filters";
import { frcEventMatchExtras, type FrcMatchExtras } from "@/lib/frc-first";
import { parseEventId } from "./format";
import { notFound, seasonRange } from "./v1";

/** FRC score splits and videos by match. FTC's splits come with the event, and FIRST lists no match videos. */
export const loadMatchExtras = async (program: Program, id: string): Promise<FrcMatchExtras> => (program === "frc" ? frcEventMatchExtras(id) : {});

export async function loadEvent(program: Program, rawId: string) {
  const parsed = parseEventId(program, rawId);
  const { first, last } = await seasonRange(program);
  const ev =
    parsed && parsed.season >= first && parsed.season <= last
      ? await (program === "frc" ? loadFrcEvent(parsed.id) : loadFtcEvent(parsed.season, parsed.code))
      : null;
  if (!parsed || !ev) throw notFound(`No such event. Ids look like ${program === "frc" ? "2026hiho" : "2025USHICMP"}.`);
  return { ev, id: parsed.id, maxAge: ev.live ? 60 : 300 };
}
