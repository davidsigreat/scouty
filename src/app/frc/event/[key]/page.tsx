import { EventHome } from "@/components/event/PreviewView";
import { eventMetadata, eventPage } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "./resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "");

export default eventPage(resolveEvent, EventHome);
