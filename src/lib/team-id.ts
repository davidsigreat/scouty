/**
 * A robot at an event. Normally the team number; at offseason events a team can bring extra robots,
 * which TBA lists as "4414B", "4414C"… Those are separate entries, so they stay strings and never
 * equal (or count toward) the main team's number.
 */
export type TeamId = number | string;

/** "frc254" -> 254, "frc4414B" -> "4414B". */
export function teamIdFromKey(key: string): TeamId {
  const id = key.replace(/^frc/, "");
  return /^\d+$/.test(id) ? Number(id) : id;
}

/** The team a robot belongs to: "4414B" -> 4414. */
export const teamNumberOf = (id: TeamId): number => (typeof id === "number" ? id : parseInt(id, 10));

/** By team number, main robot first. */
export const compareTeams = (a: TeamId, b: TeamId): number =>
  teamNumberOf(a) - teamNumberOf(b) || String(a).localeCompare(String(b));
