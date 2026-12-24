import { AdvancementView } from "@/components/event/AdvancementView";
import { eventMetadata, eventPage } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "advancement");

export default eventPage(resolveEvent, AdvancementView);
