import { eventMetadata, eventPage } from "@/components/event/route";
import { BracketTab } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "bracket");

export default eventPage(resolveEvent, BracketTab);
