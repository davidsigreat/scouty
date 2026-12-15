import { Suspense } from "react";
import type { Metadata } from "next";
import { ComparePage } from "@/components/teams/ComparePage";
import { compareMetadata } from "@/lib/og";
import { Skeleton } from "@/components/ui";
import { ftcSeasonLabel } from "@/lib/seasons";
import { ftcSeasonList } from "@/lib/teams/ftc";

export async function generateMetadata({ searchParams }: PageProps<"/ftc/compare">): Promise<Metadata> {
  const sp = await searchParams;
  return compareMetadata("ftc", sp.teams, sp.season);
}

async function Content({ searchParams }: PageProps<"/ftc/compare">) {
  const sp = await searchParams;
  const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const seasons = (await ftcSeasonList()).map((y) => ({ value: y, label: ftcSeasonLabel(y) }));
  return <ComparePage program="ftc" seasons={seasons} asked={text(sp.season)} teams={text(sp.teams)} />;
}

export default function Page(props: PageProps<"/ftc/compare">) {
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Content {...props} />
    </Suspense>
  );
}
