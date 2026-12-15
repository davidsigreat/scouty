import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { RegionPage } from "@/components/regions/RegionPage";
import { Skeleton } from "@/components/ui";
import { regionBySlug } from "@/lib/regions/list";

type Props = PageProps<"/region/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const region = regionBySlug((await params).slug);
  if (!region) return { title: "Region not found" };
  return { title: `${region.name} FRC & FTC`, description: `Top FRC and FTC teams, upcoming events and recent winners in ${region.name}.` };
}

async function Content({ params }: Props) {
  const region = regionBySlug((await params).slug);
  if (!region) notFound();
  return <RegionPage region={region} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
