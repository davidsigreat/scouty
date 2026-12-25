import Link from "@/components/Link";
import { Suspense } from "react";
import { AlliancePicker } from "@/components/prep/AlliancePicker";
import { attempt, Card, DataError, Empty, Skeleton } from "@/components/ui";
import { hasPicks } from "@/lib/event/tabs";
import type { NEvent } from "@/lib/event/types";
import { loadPicks } from "@/lib/prep/load-picks";

/** Helps a team choose partners in the alliance selection. */
export function PicksView({ ev }: { ev: NEvent }) {
  if (!hasPicks(ev)) {
    return (
      <Card title="Alliance picks">
        <Empty>
          {ev.alliances.length ? "Alliances have been picked." : "There's no alliance selection to help with here."}{" "}
          <Link href={`${ev.basePath}${ev.alliances.length ? "/bracket" : ""}`} className="text-sky-300 hover:underline">
            See the {ev.alliances.length ? "bracket" : "event"}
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
  const res = await attempt(loadPicks(ev));
  if (res.error) return <DataError error={res.error} />;
  if (!res.data.teams.some((t) => t.v.total !== null)) {
    return (
      <Card title="Alliance picks">
        <Empty>None of these teams have stats yet.</Empty>
      </Card>
    );
  }
  return (
    <Card title="Alliance picks">
      {res.data.oldSeason && (
        <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          These are {res.data.oldSeason} numbers, because the {ev.seasonLabel} season hasn&apos;t started. The game changes every year, so treat them as a rough guide.
        </p>
      )}
      <AlliancePicker program={ev.program} id={ev.basePath} teams={res.data.teams} source={res.data.source} stat={res.data.stat} />
    </Card>
  );
}
