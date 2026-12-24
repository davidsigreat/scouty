import { eventMetadata, eventPage } from "@/components/event/route";
import { QualsView } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "results");

export default eventPage(resolveEvent, QualsView);
