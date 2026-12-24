import { eventMetadata, eventPage } from "@/components/event/route";
import { InsightsView } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "insights");

export default eventPage(resolveEvent, InsightsView);
