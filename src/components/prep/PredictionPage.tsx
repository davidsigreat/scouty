import Link from "@/components/Link";
import { MatchPrediction } from "@/components/prep/MatchPrediction";
import { attempt, Card, DataError, ProgramBadge } from "@/components/ui";
import { prepSeason } from "@/lib/prep/load";
import { ALLIANCE_SIZE, parseAlliance } from "@/lib/prep/predict";

/** Pick any teams and see how a match between them could go. */
export async function PredictionPage({ program, red, blue }: { program: "frc" | "ftc"; red: string | undefined; blue: string | undefined }) {
  const res = await attempt(prepSeason(program));
  const size = ALLIANCE_SIZE[program];
  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program={program} /> {res.data?.label}
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Match prediction</h1>
        <p className="text-sm text-neutral-400">Pick the teams in a match to see each alliance&apos;s strengths and chance to win. The address updates as you type, so you can share it.</p>
        <nav className="mt-3 flex gap-1.5 text-sm">
          {(["frc", "ftc"] as const).map((p) => (
            <Link
              key={p}
              href={`/${p}/match-prediction`}
              aria-current={p === program ? "page" : undefined}
              className={`tap rounded-md px-2.5 py-1 ${p === program ? "bg-white/15 text-white" : "bg-white/5 text-neutral-300 hover:bg-white/10"}`}
            >
              {p.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>
      <Card>
        {res.error ? (
          <DataError error={res.error} />
        ) : (
          <MatchPrediction key={program} program={program} season={res.data.label} spread={res.data.spread} red={parseAlliance(red, size)} blue={parseAlliance(blue, size)} editable />
        )}
      </Card>
    </div>
  );
}
