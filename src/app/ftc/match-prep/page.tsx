import { Suspense } from "react";
import type { Metadata } from "next";
import { PrepPage } from "@/components/prep/PrepPage";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "FTC match prep", description: "Pick the teams in an FTC match to compare the alliances and see each one's chance to win." };

async function Content({ searchParams }: PageProps<"/ftc/match-prep">) {
  const sp = await searchParams;
  const text = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  return <PrepPage program="ftc" red={text(sp.red)} blue={text(sp.blue)} />;
}

export default function Page(props: PageProps<"/ftc/match-prep">) {
  return (
    <Suspense fallback={<Skeleton lines={10} />}>
      <Content {...props} />
    </Suspense>
  );
}
