"use client";

import { useSearchParams } from "next/navigation";
import { ALLIANCE_SIZE, parseAlliance } from "@/lib/prep/predict";
import { MatchPrediction, type TeamOption } from "./MatchPrediction";

/** The match prediction with an event's teams to choose from. The choice is kept in the address. */
export function EventPrediction({ program, season, spread, options }: { program: "frc" | "ftc"; season: string; spread: number | null; options: TeamOption[] }) {
  const q = useSearchParams();
  const pick = (c: "red" | "blue") => parseAlliance(q.get(c), ALLIANCE_SIZE[program]).filter((t) => options.some((o) => o.team === t));
  return <MatchPrediction program={program} season={season} spread={spread} red={pick("red")} blue={pick("blue")} options={options} editable />;
}
