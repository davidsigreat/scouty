import "server-only";
import type { Metadata } from "next";
import { io } from "next/cache";
import { attempt } from "@/components/ui";
import { matchImage, matchText } from "@/lib/event/match-card";
import type { NEvent } from "@/lib/event/types";
import { sharing } from "@/lib/og";

/** A match page's title and share picture. Without the match, the event's own (from the layout) are used. */
export async function matchMetadata(event: Promise<NEvent | null>, slug: string): Promise<Metadata> {
  await io(); // match pages aren't saved
  const ev = (await attempt(event)).data;
  const m = ev?.matches.find((x) => x.slug === slug);
  if (!ev || !m) return {};
  const { title, description } = matchText(ev, m);
  return { title: { absolute: `${title} · AllianceScope` }, description, ...sharing(matchImage(ev, m), `${title}. ${description}`) };
}
