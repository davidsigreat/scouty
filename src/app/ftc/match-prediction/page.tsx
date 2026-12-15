import { Suspense } from "react";
import type { Metadata } from "next";
import { PredictionPage } from "@/components/prep/PredictionPage";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "FTC match prediction", description: "Pick the teams in an FTC match to compare the alliances and see each one's chance to win." };

async function Content({ searchParams }: PageProps<"/ftc/match-prediction">) {
  const sp = await searchParams;
  const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return <PredictionPage program="ftc" red={text(sp.red)} blue={text(sp.blue)} />;
}

export default function Page(props: PageProps<"/ftc/match-prediction">) {
  return (
    <Suspense fallback={<Skeleton lines={10} />}>
      <Content {...props} />
    </Suspense>
  );
}
