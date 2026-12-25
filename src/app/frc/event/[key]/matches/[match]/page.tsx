import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { matchMetadata } from "@/components/event/match-metadata";
import { MatchView } from "@/components/event/MatchView";
import { attempt, DataError, Skeleton } from "@/components/ui";
import { loadFrcMatch } from "@/lib/event/match";
import { resolveEvent } from "../../resolve";

type Props = PageProps<"/frc/event/[key]/matches/[match]">;

export async function generateMetadata({ params }: Props) {
  const { key, match } = await params;
  return matchMetadata(resolveEvent({ key }), decodeURIComponent(match).toLowerCase());
}

async function Body({ params }: Props) {
  await io(); // too many match pages to save (see saveOnlyIfWorthIt)
  const { key, match } = await params;
  const slug = decodeURIComponent(match).toLowerCase();
  if (!/^(qm|ef|qf|sf|f)\d+(m\d+)?$/.test(slug)) notFound();
  const evRes = await attempt(resolveEvent({ key }));
  if (evRes.error) return <DataError error={evRes.error} />;
  if (!evRes.data) notFound();
  const res = await attempt(loadFrcMatch(`${key.toLowerCase()}_${slug}`));
  if (res.error) return <DataError error={res.error} />;
  if (!res.data) notFound();
  return <MatchView ev={evRes.data} m={res.data} slug={slug} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Body {...props} />
    </Suspense>
  );
}
