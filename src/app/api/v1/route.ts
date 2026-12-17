import { route, seasonRange } from "@/lib/api/v1";
import { STATBOTICS_SITE } from "@/lib/statbotics-site";

/** What the API has: /api/v1. Documented on /developers. */
export const GET = route(async () => {
  const [frc, ftc] = await Promise.all([seasonRange("frc"), seasonRange("ftc")]);
  return {
    body: {
      name: "AllianceScope API",
      version: 1,
      docs: "/developers",
      currentSeason: { frc: frc.current, ftc: ftc.current },
      endpoints: [
        "/api/v1/{program}/events",
        "/api/v1/{program}/events/{id}",
        "/api/v1/{program}/events/{id}/{teams|matches|rankings|alliances|awards}",
        "/api/v1/{program}/events/{id}/matches/{match}",
        "/api/v1/{program}/events/{id}/predictions",
        "/api/v1/{program}/events/{id}/suggestions?alliance=&taken=",
        "/api/v1/{program}/predict?red=&blue=",
        "/api/v1/{program}/teams",
        "/api/v1/{program}/teams/{number}",
        "/api/v1/{program}/teams/{number}/{events|matches|history}",
        "/api/v1/{program}/teams/{number}/logo",
        "/api/v1/{program}/stats",
        "/api/v1/search?type={frc-teams|ftc-teams|frc-events|ftc-events}&q=",
      ],
      sources: ["https://www.thebluealliance.com", "https://ftcscout.org", STATBOTICS_SITE, "https://www.firstinspires.org"],
    },
    maxAge: 3600,
  };
});
