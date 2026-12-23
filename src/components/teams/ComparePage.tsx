import Link from "@/components/Link";
import { HistoryChart } from "@/components/teams/HistoryChart";
import { Card, ProgramBadge } from "@/components/ui";
import { parseTeams } from "@/lib/teams/history-types";

/** Compare teams through a season. `seasons` is newest first. */
export function ComparePage({
  program,
  seasons,
  asked,
  teams,
}: {
  program: "frc" | "ftc";
  seasons: { value: number; label: string }[];
  asked: string | undefined;
  teams: string | undefined;
}) {
  const season = seasons.find((s) => String(s.value) === asked) ?? seasons[0];
  const list = parseTeams(teams);
  const stat = program === "frc" ? "EPA" : "OPR";
  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program={program} /> {season.label} season
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Compare {program.toUpperCase()} teams</h1>
        <p className="text-sm text-neutral-400">
          See how up to five teams&apos; {stat} changed through the season.{" "}
          <Link href={`/about#${stat.toLowerCase()}`} className="underline hover:text-neutral-200">
            What is {stat}?
          </Link>
        </p>
      </header>
      <Card>
        <div className="space-y-4">
          <form className="flex items-end gap-2">
            {list.length > 0 && <input type="hidden" name="teams" value={list.join(",")} />}
            <label className="flex flex-col gap-1 text-xs text-neutral-400">
              Season
              <select
                key={season.value}
                name="season"
                defaultValue={season.value}
                className="rounded-md border border-white/10 bg-neutral-900 px-2 py-1.5 text-sm text-neutral-100 focus:border-sky-400 focus:outline-none"
              >
                {seasons.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="rounded-md bg-white/10 px-3 py-1.5 text-sm hover:bg-white/15">
              Change season
            </button>
          </form>
          <HistoryChart key={season.value} program={program} season={season.value} seasonLabel={season.label} teams={list} syncUrl />
        </div>
      </Card>
    </div>
  );
}
