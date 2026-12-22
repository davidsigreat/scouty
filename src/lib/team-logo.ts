import "server-only";
import { ftcTeamAvatar } from "@/lib/ftcscout";
import { currentSeasons } from "@/lib/seasons";
import { submittedFtcLogo } from "@/lib/submitted-logos";
import { tbaTeamAvatar } from "@/lib/tba";

const LONG = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000";

/** A team's logo, in FRC from a given season or the current one: a PNG for FRC; for FTC a redirect to the logo the team emailed in, else to FTCScout's image; or null if it has none. */
export async function teamLogo(program: "frc" | "ftc", number: number, year?: number): Promise<Response | null> {
  if (program === "frc") {
    const { frc } = await currentSeasons();
    const dataUrl = await tbaTeamAvatar(number, year && year <= frc ? year : frc);
    if (!dataUrl) return null;
    const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
    return new Response(bytes, { headers: { "Content-Type": "image/png", "Cache-Control": LONG } });
  }
  const sent = submittedFtcLogo(number);
  if (sent) return new Response(null, { status: 302, headers: { Location: sent, "Cache-Control": LONG } });
  const url = await ftcTeamAvatar(number);
  return url?.startsWith("https://") ? new Response(null, { status: 302, headers: { Location: url, "Cache-Control": LONG } }) : null;
}
