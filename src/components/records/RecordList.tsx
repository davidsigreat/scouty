import Link from "@/components/Link";
import { Card, Empty, TeamLink, type Program } from "@/components/ui";
import type { RecordRow } from "@/lib/records/build";
import type { TeamId } from "@/lib/team-id";

function Teams({ program, teams }: { program: Program; teams: TeamId[] }) {
  return teams.map((t, i) => (
    <span key={t}>
      {i > 0 && ", "}
      <TeamLink program={program} number={t} />
    </span>
  ));
}

/** One list of matches, best first. */
export function RecordList({ program, title, note, rows }: { program: Program; title: string; note: string; rows: RecordRow[] }) {
  return (
    <Card title={title}>
      <p className="mb-3 text-sm text-neutral-400">{note}</p>
      {rows.length ? (
        <ol className="divide-y divide-white/5">
          {rows.map((r) => (
            <li key={`${r.href}:${r.teams}`} className="flex gap-3 py-2.5">
              <span className="w-6 shrink-0 pt-1 text-right text-sm tabular-nums text-neutral-500">{r.rank}</span>
              <span className="w-16 shrink-0 text-lg font-semibold tabular-nums">{r.value}</span>
              <div className="min-w-0 text-sm">
                <p>
                  <Teams program={program} teams={r.teams} />
                  {r.against.length > 0 && (
                    <>
                      <span className="text-neutral-400"> vs. </span>
                      <Teams program={program} teams={r.against} />
                    </>
                  )}
                </p>
                <p className="text-neutral-400">
                  <Link href={r.href} className="text-neutral-200 hover:underline">
                    {r.match}
                  </Link>
                  {" · "}
                  <Link href={r.eventHref} className="hover:underline">
                    {r.event}
                  </Link>
                  {r.score && ` · final score ${r.score[0]}–${r.score[1]}`}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>Nothing here for this season.</Empty>
      )}
    </Card>
  );
}
