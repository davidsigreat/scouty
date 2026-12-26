import { MatchPrediction } from "@/components/prep/MatchPrediction";
import { ProgramPicker } from "@/components/ProgramPicker";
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
        <div className="mt-3 flex">
          <ProgramPicker value={program} hrefs={{ frc: "/frc/match-prediction", ftc: "/ftc/match-prediction" }} />
        </div>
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
