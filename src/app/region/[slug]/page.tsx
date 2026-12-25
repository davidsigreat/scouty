import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { RegionPage } from "@/components/regions/RegionPage";
import { Skeleton } from "@/components/ui";
import { regionBySlug } from "@/lib/regions/list";

type Props = PageProps<"/region/[slug]">;

/**
 * Lets Next.js save each region's page after its first visit. It needs one example, so this is a
 * region that doesn't exist: the build then doesn't depend on the data sources.
 */
export const generateStaticParams = () => [{ slug: "none" }];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const region = regionBySlug((await params).slug);
  if (!region) return { title: "Region not found" };
  return { title: `${region.name} FRC & FTC teams and events`, description: `Top FRC and FTC teams, upcoming events and recent winners in ${region.name}.` };
}

async function Content({ params }: Props) {
  const region = regionBySlug((await params).slug);
  if (!region) {
    await io(); // don't save pages for made-up addresses
    notFound();
  }
  return <RegionPage region={region} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={14} />}>
      <Content {...props} />
    </Suspense>
  );
}
