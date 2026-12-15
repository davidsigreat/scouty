import Link from "next/link";

/** Opens the Compare page with this team already on it. */
export function CompareLink({ program, team, season }: { program: "frc" | "ftc"; team: number; season: number }) {
  return (
    <Link href={`/${program}/compare?teams=${team}&season=${season}`} className="whitespace-nowrap text-xs text-sky-300 hover:underline">
      Open in Compare →
    </Link>
  );
}
