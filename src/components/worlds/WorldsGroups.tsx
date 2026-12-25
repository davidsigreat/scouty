import { Place } from "@/components/Place";
import Link from "@/components/Link";
import { LiveBadge, ResultsPendingBadge } from "@/components/LiveBadge";
import { TeamAvatar } from "@/components/TeamAvatar";
import { dateRange, isLive } from "@/lib/format";
import type { Program, WorldsGroup, WorldsTeam } from "@/lib/worlds/build";

const spotsText = (n: number) => `${n} ${n === 1 ? "spot" : "spots"}`;

/** Live while the event is on, then "Results pending" until who advanced is posted. */
function Tag({ group: g, today }: { group: WorldsGroup; today: string }) {
  if (g.progress === "pending") return <ResultsPendingBadge />;
  return g.start && g.end && isLive(g.start, g.end, today) ? <LiveBadge /> : null;
}

/** Each event with the teams that earned a Worlds spot there. */
export function WorldsGroups({ program, groups, today }: { program: Program; groups: WorldsGroup[]; today: string }) {
  return (
    <ul className="@container divide-y divide-white/5">
      {groups.map((g) => {
        const listed = g.teams.filter((t) => t.status !== "declined");
        const declined = g.teams.filter((t) => t.status === "declined");
        return (
          <li key={g.key} id={g.key} className="scroll-mt-20 py-3 first:pt-0 last:pb-0">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="min-w-0 font-medium text-neutral-100">
                {g.href ? (
                  <Link href={g.href} className="hover:text-sky-300">
                    {g.title}
                  </Link>
                ) : (
                  g.title
                )}{" "}
                <Tag group={g} today={today} />
              </h3>
              <span className="shrink-0 text-xs text-neutral-400">{g.start && g.end && dateRange(g.start, g.end)}</span>
            </div>
            <p className="text-xs text-neutral-500">
              {g.where && <Place>{g.where}</Place>}
              {[g.spots !== null && spotsText(g.spots), NOTE[g.progress]].filter(Boolean).map((x, i) => (i || g.where ? ` · ${x}` : x))}
            </p>
            {listed.length > 0 && <Teams program={program} teams={listed} />}
            {declined.length > 0 && (
              <details className="mt-2 text-sm">
                <summary className="tap cursor-pointer text-xs text-neutral-400 hover:text-neutral-200">{declined.length} declined</summary>
                <Teams program={program} teams={declined} />
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const NOTE: Record<WorldsGroup["progress"], string> = {
  open: "",
  pending: "The event is over, but FIRST hasn't posted who advanced yet. It can take a few days.",
  error: "Couldn't load who advanced, try again in a minute",
  done: "",
};

function Teams({ program, teams }: { program: Program; teams: WorldsTeam[] }) {
  return (
    <ul className="mt-2 grid gap-x-4 text-sm *:min-w-0 @lg:grid-cols-2 @4xl:grid-cols-3">
      {teams.map((t) => (
        <li key={t.n} className="relative flex items-center gap-2 rounded py-1 hover:bg-white/[0.03] pointer-coarse:py-2">
          <TeamAvatar program={program} number={t.n} />
          <span className="min-w-0 flex-1 truncate">
            <Link href={`/${program}/team/${t.n}`} className="text-sky-300 after:absolute after:inset-0 hover:underline">
              {t.n}
            </Link> <span className="text-neutral-300">{t.name}</span>
          </span>
          <span className="max-w-[45%] shrink-0 truncate text-xs text-neutral-500" title={t.how || undefined}>
            {t.status === "absent" ? "Didn't attend" : t.how}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Spots still to be won: one line per event. */
export function OpenSpots({ groups, today }: { groups: WorldsGroup[]; today: string }) {
  return (
    <ul className="grid gap-x-6 text-sm *:min-w-0 lg:grid-cols-2">
      {groups.map((g) => (
        <li key={g.key} id={g.key} className="relative flex scroll-mt-20 items-center gap-3 border-b border-white/5 py-1.5 hover:bg-white/[0.03] pointer-coarse:py-2.5">
          <span className="w-24 shrink-0 text-xs text-neutral-400">{g.start && g.end ? dateRange(g.start, g.end, false) : "No date yet"}</span>
          <span className="min-w-0 flex-1 sm:truncate">
            {g.href ? (
              <Link href={g.href} className="text-neutral-100 after:absolute after:inset-0 hover:text-sky-300">
                {g.title}
              </Link>
            ) : (
              g.title
            )}
          </span>
          <Tag group={g} today={today} />
          {g.spots !== null && <span className="shrink-0 tabular-nums text-neutral-300">{spotsText(g.spots)}</span>}
        </li>
      ))}
    </ul>
  );
}
