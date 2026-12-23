/**
 * Logos that teams emailed in, which win over FTCScout's (FTC) and FIRST's avatars (FRC). To add
 * one: save the image as public/team-logos/<program>/<number>.png and add the number here. Make it
 * square and 168×168: the largest is drawn at 56, on screens with up to 3 dots per pixel. Only add a
 * logo the team sent or agreed to; take it out if they ask.
 */
const SUBMITTED: Record<"frc" | "ftc", Set<number>> = {
  frc: new Set([
    359, // Hawaiian Kids (Waialua)
  ]),
  ftc: new Set([
    // Crusaders (St Louis School, Honolulu)
    22536, 23647, 24056, 37335, 38353, 38354,
    20059, // Pink Rubber Duckies (Punahou)
    35703, 35704, 35705, 35706, // Hawaiian Kids (Waialua), same logo as FRC 359
  ]),
};

/** The path of a team's emailed-in logo, or null if it hasn't sent one. */
export function submittedLogo(program: "frc" | "ftc", number: number): string | null {
  return SUBMITTED[program].has(number) ? `/team-logos/${program}/${number}.png` : null;
}

/** Logos teams send are smooth artwork, not 40×40 pixel art, so they shouldn't be drawn pixelated. */
export const SMOOTH_LOGO_CLASS = "object-contain [image-rendering:auto]";

/** A mailto link asking a team to send its logo, or null when no contact address is set. */
export function logoRequestHref(contact: string | null, number: number): string | null {
  if (!contact) return null;
  const subject = `Logo for FTC team ${number}`;
  const body = [
    `Team number: ${number}`,
    "",
    "Please attach your team's logo as a square PNG, at least 128×128 pixels.",
    "By sending it, you confirm you're on this team and that AllianceScope may show it on its pages.",
    "You can ask us to take it down at any time.",
  ].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
