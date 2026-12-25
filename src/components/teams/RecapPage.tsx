import Link from "@/components/Link";
import { ShareImage } from "@/components/ShareImage";
import { attempt, Card, DataError, Empty, ProgramBadge } from "@/components/ui";
import { teamRecap } from "@/lib/teams/recap";

/** A team's season as one image to share. */
export async function RecapPage({ program, number, season, seasonLabel }: { program: "frc" | "ftc"; number: number; season: number; seasonLabel: string }) {
  const res = await attempt(teamRecap(program, number, season));
  const back = `/${program}/team/${number}?${program === "frc" ? "year" : "season"}=${season}`;
  const image = `/og/recap/${program}/${number}?season=${season}`;
  const r = res.data;
  const alt = r
    ? [
        `${program.toUpperCase()} ${number} ${r.team.name}, ${seasonLabel} season`,
        r.best && `best event ${r.best.name}: ${r.best.result}`,
        r.growth && `${r.growth.label} from ${r.growth.from.toFixed(1)} to ${r.growth.to.toFixed(1)}`,
        r.awards.length > 0 && `awards: ${r.awards.join(", ")}`,
      ]
        .filter(Boolean)
        .join("; ")
    : "";
  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program={program} />{" "}
          <Link href={back} className="hover:underline">
            Team {number}
          </Link>
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {seasonLabel} {r?.ongoing ? "season so far" : "season recap"}
        </h1>
      </header>
      {res.error ? (
        <DataError error={res.error} />
      ) : !r ? (
        <Card>
          <Empty>Team {number} has no official results in {seasonLabel}.</Empty>
        </Card>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn by our own /og route at this size */}
          <img src={image} alt={alt} width={1200} height={630} className="h-auto w-full max-w-3xl rounded-xl border border-white/10 bg-white/5" />
          <ShareImage image={image} file={`${program}-${number}-${season}-recap.png`} hint="The link shows this image when you post it in Discord or on Chief Delphi." />
        </>
      )}
    </div>
  );
}
