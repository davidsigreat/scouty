import { eventMetadata, eventPage } from "@/components/event/route";
import { RankingsView } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "rankings");

export default eventPage(resolveEvent, RankingsView);
