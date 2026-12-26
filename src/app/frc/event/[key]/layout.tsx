import { eventLayout, eventMetadata } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "./resolve";

/**
 * No generateStaticParams here: with it, Next.js saves a copy of each page on its first visit. Most
 * pages of old events are only ever opened once, by a crawler, and saving one costs far more than
 * making it again from the saved event data.
 */

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle);

export default eventLayout(resolveEvent);
