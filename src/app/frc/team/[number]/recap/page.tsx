import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { RecapPage } from "@/components/teams/RecapPage";
import { Skeleton } from "@/components/ui";
import { sharing } from "@/lib/og";
import { currentSeasons } from "@/lib/seasons";
import { frcLatestSeason } from "@/lib/teams/frc";

type Props = PageProps<"/frc/team/[number]/recap">;

async function read({ params, searchParams }: Props) {
  const number = Number((await params).number);
  const asked = (await searchParams).year;
  const season = typeof asked === "string" && /^\d{4}$/.test(asked) ? Number(asked) : await frcLatestSeason().catch(async () => (await currentSeasons()).frc);
  return { number, season, label: String(season), ok: Number.isInteger(number) && number > 0 && number < 1_000_000 };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { number, season, label, ok } = await read(props);
  if (!ok) return { title: "Season recap" };
  const title = `FRC ${number} ${label} recap`;
  return { title, description: `Record, best event, awards and growth of FRC ${number} in ${label}.`, ...sharing(`/og/recap/frc/${number}?season=${season}`, title) };
}

async function Content(props: Props) {
  const { number, season, label, ok } = await read(props);
  if (!ok) notFound();
  return <RecapPage program="frc" number={number} season={season} seasonLabel={label} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Content {...props} />
    </Suspense>
  );
}
