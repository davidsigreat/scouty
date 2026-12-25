import Link from "@/components/Link";
import { OddsTable } from "@/components/prep/OddsTable";
import { Card, Skeleton } from "@/components/ui";
import type { OddsInput } from "@/lib/prep/load-odds";

/** Where each team is likely to finish in the qualification rankings. */
export function OddsCard({ odds, stat }: { odds: OddsInput; stat: string }) {
  const { teams, left } = odds;
  const ranked = teams.some((t) => t.rank !== null);
  const guessed = teams.filter((t) => t.guessed).length;
  return (
    <Card
      title="Where teams may finish"
      action={
        <Link href="/about#odds" className="text-xs text-sky-300 hover:underline">
          How it works
        </Link>
      }
    >
      <p className="mb-3 text-sm text-neutral-300">
        {left === null
          ? `The schedule isn't out yet, so this plays the qualification matches 4,000 times with random schedules, using each team's ${stat}.`
          : `This plays the ${left} qualification ${left === 1 ? "match" : "matches"} without a score 4,000 times, using each team's ${stat}${ranked ? ". Results so far are kept" : " and the schedule"}.`}
      </p>
      <OddsTable odds={odds} stat={stat} waiting={<Skeleton lines={12} />} />
      {guessed > 0 && (
        <p className="mt-3 text-xs text-neutral-400">
          {guessed === 1 ? "One team hasn't" : `${guessed} teams haven't`} played this season, so {guessed === 1 ? "its" : "their"} odds are a guess.
        </p>
      )}
    </Card>
  );
}
