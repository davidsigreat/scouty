/**
 * FTC logos that teams emailed in, which win over FTCScout's. To add one: save the image as
 * public/team-logos/ftc/<number>.png (square, at least 128×128) and add the number here.
 * Only add a logo sent by someone on that team; take it out if they ask.
 */
const FTC_SUBMITTED = new Set<number>([]);

/** The path of a team's emailed-in logo, or null if it hasn't sent one. */
export function submittedFtcLogo(number: number): string | null {
  return FTC_SUBMITTED.has(number) ? `/team-logos/ftc/${number}.png` : null;
}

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
