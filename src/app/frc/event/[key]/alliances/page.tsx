import { PicksView } from "@/components/prep/PicksView";
import { eventMetadata, eventPage } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "alliances");

export default eventPage(resolveEvent, PicksView);
