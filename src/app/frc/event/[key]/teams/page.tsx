import { eventMetadata, eventPage } from "@/components/event/route";
import { TeamsView } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "teams");

export default eventPage(resolveEvent, TeamsView);
