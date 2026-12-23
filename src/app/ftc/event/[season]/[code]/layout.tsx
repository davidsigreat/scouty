import { eventLayout, eventMetadata } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "./resolve";

/**
 * Lets Next.js save an event's pages after their first visit (see saveOnlyIfWorthIt). It needs one
 * example, so this is an event that doesn't exist: the build then doesn't depend on the data sources.
 */
export const generateStaticParams = () => [{ season: "none", code: "none" }];

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle);

export default eventLayout(resolveEvent);
