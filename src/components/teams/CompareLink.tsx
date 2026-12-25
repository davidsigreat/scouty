import Link from "@/components/Link";

/** Links to the team's recap card and to the Compare page with this team already on it. */
export function CompareLink({ program, team, season }: { program: "frc" | "ftc"; team: number; season: number }) {
  return (
    <span className="flex flex-wrap justify-end gap-x-4 whitespace-nowrap text-xs text-sky-300">
      <Link href={`/${program}/team/${team}/recap?${program === "frc" ? "year" : "season"}=${season}`} className="tap hover:underline">
        Season recap card →
      </Link>
      <Link href={`/${program}/compare?teams=${team}&season=${season}`} className="tap hover:underline">
        Open in Compare →
      </Link>
    </span>
  );
}
