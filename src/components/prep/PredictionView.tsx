import Link from "next/link";
import { Suspense } from "react";
import { EventPrediction } from "@/components/prep/EventPrediction";
import { attempt, Card, DataError, Empty, Skeleton } from "@/components/ui";
import { loadPreview } from "@/lib/event/preview";
import { hasPrediction } from "@/lib/event/tabs";
import type { NEvent } from "@/lib/event/types";
import { prepSeason } from "@/lib/prep/load";
import { ALLIANCE_SIZE, allianceSum, winChance } from "@/lib/prep/predict";

/** Until an event is over: pick any of its teams to compare, and who's favored in the matches still to play. */
export function PredictionView({ ev }: { ev: NEvent }) {
  if (!hasPrediction(ev)) {
    return (
      <Card title="Match prediction">
        <Empty>
          {ev.matches.some((m) => m.redScore !== null) ? "This event is over, so there's nothing left to predict." : "There's nothing to predict for this event."}{" "}
          <Link href={ev.basePath} className="text-sky-300 hover:underline">
            See the event
          </Link>
        </Empty>
      </Card>
    );
  }
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Body ev={ev} />
    </Suspense>
  );
}

async function Body({ ev }: { ev: NEvent }) {
  const res = await attempt(Promise.all([loadPreview(ev), prepSeason(ev.program)]));
  if (res.error) return <DataError error={res.error} />;
  const [{ rows, season, lastSeason }, { spread }] = res.data;
  const size = ALLIANCE_SIZE[ev.program];
  const stats = new Map(rows.map((r) => [r.team, r]));
  const total = (teams: NEvent["matches"][number]["red"]) => {
    const found = teams.flatMap((t) => stats.get(t) ?? []);
    return found.length === size ? allianceSum(found, "total") : null;
  };
  const left = ev.matches
    .filter((m) => m.redScore === null && m.blueScore === null && m.red.length === size && m.blue.length === size)
    .map((m) => ({ ...m, chance: winChance(ev.program, total(m.red), total(m.blue), spread) }));
  // Extra robots ("4414B") have no stats of their own, so they can't be compared.
  const options = ev.teams.filter((t) => typeof t.number === "number").map((t) => ({ team: t.number, name: t.name }));

  return (
    <div className="space-y-5">
      <Card
        title="Match prediction"
        action={
          <Link href={`/${ev.program}/match-prediction`} className="text-xs text-sky-300 hover:underline">
            Use any teams →
          </Link>
        }
      >
        {lastSeason && (
          <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
            These are {season} numbers, because the {ev.seasonLabel} season hasn&apos;t started. The game changes every year, so treat them as a rough guide.
          </p>
        )}
        <EventPrediction program={ev.program} season={season} spread={spread} options={options} />
      </Card>

      <Card title={`Matches without a score yet${left.length ? ` · ${left.length}` : ""}`}>
        {left.length ? (
          <ul className="divide-y divide-white/5 text-sm">
            {left.map((m) => {
              const pct = m.chance === null ? null : Math.round(m.chance * 100);
              return (
                <li key={m.key}>
                  <Link href={`${ev.basePath}/matches/${m.slug}`} className="-mx-2 block rounded-md px-2 py-2 hover:bg-white/5">
                    <span className="flex items-baseline justify-between gap-2 tabular-nums">
                      <span className={`flex-1 ${pct !== null && pct > 50 ? "font-semibold text-red-200" : "text-neutral-300"}`}>{m.red.join(" · ")}</span>
                      <span className="shrink-0 text-xs text-neutral-400">{m.label}</span>
                      <span className={`flex-1 text-right ${pct !== null && pct < 50 ? "font-semibold text-sky-200" : "text-neutral-300"}`}>{m.blue.join(" · ")}</span>
                    </span>
                    {pct === null ? (
                      <span className="mt-1 block text-center text-xs text-neutral-400">Not enough stats to predict</span>
                    ) : (
                      <span className="mt-1.5 flex items-center gap-2 text-xs tabular-nums">
                        <span className="w-8 text-red-300">{pct}%</span>
                        <span className="flex h-2 flex-1 gap-0.5 overflow-hidden rounded-full">
                          <span className="bg-red-500/80" style={{ width: `${pct}%` }} />
                          <span className="flex-1 bg-sky-500/80" />
                        </span>
                        <span className="w-8 text-right text-sky-300">{100 - pct}%</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>{ev.matches.length ? "No matches are scheduled right now." : "The match schedule isn't out yet. Each match's win chance will show here."}</Empty>
        )}
      </Card>
    </div>
  );
}
