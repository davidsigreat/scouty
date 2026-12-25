import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { matchMetadata } from "@/components/event/match-metadata";
import { MatchView } from "@/components/event/MatchView";
import { attempt, DataError, Skeleton } from "@/components/ui";
import { loadFtcMatch } from "@/lib/event/match";
import { resolveEvent } from "../../resolve";

type Props = PageProps<"/ftc/event/[season]/[code]/matches/[match]">;

export async function generateMetadata({ params }: Props) {
  const { season, code, match } = await params;
  return matchMetadata(resolveEvent({ season, code }), match);
}

async function Body({ params }: Props) {
  await io(); // too many match pages to save (see saveOnlyIfWorthIt)
  const { season, code, match } = await params;
  const id = Number(match);
  if (!Number.isInteger(id)) notFound();
  const evRes = await attempt(resolveEvent({ season, code }));
  if (evRes.error) return <DataError error={evRes.error} />;
  if (!evRes.data) notFound();
  const res = await attempt(loadFtcMatch(Number(season), decodeURIComponent(code).toUpperCase(), id));
  if (res.error) return <DataError error={res.error} />;
  if (!res.data) notFound();
  return <MatchView ev={evRes.data} m={res.data} slug={String(id)} />;
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<Skeleton lines={12} />}>
      <Body {...props} />
    </Suspense>
  );
}
