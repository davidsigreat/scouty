import Link from "@/components/Link";
import { TeamAvatar } from "@/components/TeamAvatar";
import { WorldsStarKey } from "@/components/worlds/WorldsStar";
import { attempt, Card, DataError, Empty, ProgramBadge, TeamLink } from "@/components/ui";
import { fmt, precise } from "@/lib/format";
import { teamListHref, type Region } from "@/lib/regions/list";
import { regionTeams } from "@/lib/regions/load";

/** One program's strongest teams, in a region or everywhere (null). */
export async function TopTeams({ region, program, top = 10 }: { region: Region | null; program: "frc" | "ftc"; top?: number }) {
  const res = await attempt(regionTeams(region, program, top));
  const P = program.toUpperCase();
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <ProgramBadge program={program} /> Top teams {res.data?.season}
        </span>
      }
      action={
        (!region || region[program]) && (
          <Link href={teamListHref(region, program)} className="tap-text whitespace-nowrap text-xs text-sky-300 hover:underline">
            {res.data?.total ? `All ${res.data.total.toLocaleString("en-US")} teams →` : "All teams →"}
            <span className="sr-only"> for {program.toUpperCase()}</span>
          </Link>
        )
      }
    >
      {res.error ? (
        <DataError error={res.error} />
      ) : !res.data?.rows.length ? (
        <Empty>{res.data ? `No ${P} results here this season.` : `There's no ${P} team list for this region.`}</Empty>
      ) : (
        <>
          <ol className="divide-y divide-white/5 text-sm">
            {res.data.rows.map((t, i) => (
              <li key={t.n} title={precise(t.value)} className="relative flex items-center gap-2 py-1.5 hover:bg-white/[0.03] pointer-coarse:py-2.5">
                <span className="w-5 shrink-0 text-right tabular-nums text-neutral-500">{i + 1}</span>
                <TeamAvatar program={program} number={t.n} />
                <span className="clip-name min-w-0 flex-1">
                  <TeamLink program={program} number={t.n} season={res.data?.season} className="text-sky-300 after:absolute after:inset-0" /> <span className="text-neutral-300">{t.name}</span>
                  {t.city && <span className="text-neutral-500"> · {t.city}</span>}
                </span>
                {t.record && <span className="hidden tabular-nums text-neutral-400 sm:inline">{t.record}</span>}
                <span className="w-12 shrink-0 text-right font-semibold tabular-nums">{fmt(t.value)}</span>
              </li>
            ))}
          </ol>
          <WorldsStarKey program={program} season={res.data.season} teams={res.data.rows.map((t) => t.n)} className="mt-2" />
          <p className="mt-2 text-xs text-neutral-500">
            {program === "frc" ? "By EPA from Statbotics." : `By best npOPR at an event${region ? " in this FTC region" : ""}, from FTCScout.`}
          </p>
        </>
      )}
    </Card>
  );
}
