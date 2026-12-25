import type { Metadata } from "next";
import { parseTeams } from "@/lib/teams/history-types";

/** Metadata that makes a shared link show a preview card. Titles and descriptions come from the page's own. */
export function sharing(image: string, alt: string): Pick<Metadata, "openGraph" | "twitter"> {
  const images = [{ url: image, width: 1200, height: 630, alt }];
  return { openGraph: { siteName: "AllianceScope", type: "website", images }, twitter: { card: "summary_large_image", images } };
}

/** "?season=2025" when a page address names a season; "" otherwise. */
export function seasonQuery(v: string | string[] | undefined): string {
  return typeof v === "string" && /^\d{4}$/.test(v) ? `?season=${v}` : "";
}

export function compareMetadata(program: "frc" | "ftc", teams: string | string[] | undefined, season: string | string[] | undefined): Metadata {
  const P = program.toUpperCase();
  const list = parseTeams(typeof teams === "string" ? teams : undefined);
  const title = list.length ? `Compare ${P} ${list.join(", ")}` : `Compare ${P} teams`;
  const q = seasonQuery(season);
  return {
    title,
    description: `See how ${P} teams' ${program === "frc" ? "EPA" : "OPR"} changed through the season, side by side, and every match two teams have played with or against each other.`,
    ...(list.length ? sharing(`/og/compare/${program}${q || "?"}${q ? "&" : ""}teams=${list.join(",")}`, title) : {}),
  };
}
