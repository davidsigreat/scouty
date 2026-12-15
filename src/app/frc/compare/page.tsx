import { Suspense } from "react";
import type { Metadata } from "next";
import { ComparePage } from "@/components/teams/ComparePage";
import { compareMetadata } from "@/lib/og";
import { Skeleton } from "@/components/ui";
import { frcSeasonList } from "@/lib/teams/frc";

export async function generateMetadata({ searchParams }: PageProps<"/frc/compare">): Promise<Metadata> {
  const sp = await searchParams;
  return compareMetadata("frc", sp.teams, sp.season);
}

async function Content({ searchParams }: PageProps<"/frc/compare">) {
  const sp = await searchParams;
  const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const seasons = (await frcSeasonList()).map((y) => ({ value: y, label: String(y) }));
  return <ComparePage program="frc" seasons={seasons} asked={text(sp.season)} teams={text(sp.teams)} />;
}

export default function Page(props: PageProps<"/frc/compare">) {
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Content {...props} />
    </Suspense>
  );
}
