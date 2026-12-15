/** An event's type: a two- or three-letter code for badges, plus the full name. */
export type EventKind = {
  code: string;
  label: string;
  tone: "meet" | "practice" | "qualifier" | "champs" | "other";
  /** No matches are played at this type (none of FTCScout's events of these types since 2019 has any). */
  noMatches?: true;
};

const FTC: Record<string, EventKind> = {
  LeagueMeet: { code: "LM", label: "League Meet", tone: "meet" },
  LeagueTournament: { code: "LT", label: "League Tournament", tone: "qualifier" },
  Qualifier: { code: "QL", label: "Qualifying Tournament", tone: "qualifier" },
  SuperQualifier: { code: "SQ", label: "Super Qualifier", tone: "qualifier" },
  Championship: { code: "CH", label: "Championship Tournament", tone: "champs" },
  FIRSTChampionship: { code: "WC", label: "FIRST Championship", tone: "champs" },
  Premier: { code: "PR", label: "Premier Event", tone: "champs" },
  Scrimmage: { code: "SC", label: "Scrimmage", tone: "practice" },
  PracticeDay: { code: "PD", label: "Practice Day", tone: "practice", noMatches: true },
  OffSeason: { code: "OS", label: "Offseason", tone: "other" },
  NonAdvancement: { code: "NA", label: "Non-Advancement Event", tone: "other" },
  Kickoff: { code: "KO", label: "Kickoff", tone: "other", noMatches: true },
  DemoExhibition: { code: "DX", label: "Demo / Exhibition", tone: "other", noMatches: true },
  InnovationChallenge: { code: "IC", label: "Innovation Challenge", tone: "other", noMatches: true },
  Pilot: { code: "PI", label: "Pilot Event", tone: "other" },
  Workshop: { code: "WS", label: "Workshop", tone: "other", noMatches: true },
  VolunteerSignup: { code: "VS", label: "Volunteer Signup", tone: "other", noMatches: true },
  Other: { code: "OT", label: "Other", tone: "other", noMatches: true },
};

// TBA event_type codes (https://github.com/the-blue-alliance/the-blue-alliance/blob/main/src/backend/common/consts/event_type.py)
const FRC: Record<number, EventKind> = {
  0: { code: "RG", label: "Regional", tone: "qualifier" },
  1: { code: "DE", label: "District Event", tone: "qualifier" },
  2: { code: "DC", label: "District Championship", tone: "champs" },
  3: { code: "CD", label: "Championship Division", tone: "champs" },
  4: { code: "CF", label: "Championship Finals", tone: "champs" },
  5: { code: "DD", label: "District Championship Division", tone: "champs" },
  6: { code: "FC", label: "Festival of Champions", tone: "champs" },
  7: { code: "RM", label: "Remote", tone: "other" },
  99: { code: "OS", label: "Offseason", tone: "other" },
  100: { code: "PS", label: "Preseason", tone: "practice" },
};

/** A type we don't know yet; it may well be a competition. */
const OTHER: EventKind = { code: "OT", label: "Other", tone: "other" };

/**
 * Since 2026-27 FIRST files scrimmages under "NonAdvancement" along with other events that don't
 * advance teams, so those are told apart by name.
 */
export function ftcEventKind(type: string, name: string): EventKind {
  if (type === "NonAdvancement" && /scrimmage/i.test(name)) return FTC.Scrimmage;
  return FTC[type] ?? OTHER;
}

export const frcEventKind = (type: number): EventKind => FRC[type] ?? OTHER;
