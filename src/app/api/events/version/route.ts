import type { NextRequest } from "next/server";
import { parseEventId } from "@/lib/api/format";
import { loadFrcMatch, loadFtcMatch } from "@/lib/event/match";
import { versionOf } from "@/lib/event/version";
import { loadAnyEvent } from "@/lib/teams/next-match";

/** The version of an event's data, or of an event and one of its matches: /api/events/version?program=frc&event=2026hiho&match=qm12 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const program = sp.get("program");
  const match = sp.get("match");
  const id = program === "frc" || program === "ftc" ? parseEventId(program, sp.get("event") ?? "") : null;
  if (!id || (match !== null && !(program === "frc" ? /^(qm|ef|qf|sf|f)\d+(m\d+)?$/ : /^\d{1,9}$/).test(match))) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  try {
    const [ev, m] = await Promise.all([
      loadAnyEvent(program as "frc" | "ftc", id.season, id.code),
      match === null ? null : program === "frc" ? loadFrcMatch(`${id.id}_${match}`) : loadFtcMatch(id.season, id.code, Number(match)),
    ]);
    if (!ev || (match !== null && !m)) return Response.json({ error: "not found" }, { status: 404 });
    // A match's page checks its event too (see MatchView), so one request covers both.
    const version = versionOf(match === null ? ev : [ev, m]);
    // Everyone watching shares one answer, kept as long as the event's data is.
    return Response.json({ version }, { headers: { "Cache-Control": "public, s-maxage=60" } });
  } catch {
    return Response.json({ error: "The data source didn't respond" }, { status: 502 });
  }
}
