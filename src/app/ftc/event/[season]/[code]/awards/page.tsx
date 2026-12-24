import { eventMetadata, eventPage } from "@/components/event/route";
import { AwardsView } from "@/components/event/views";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "awards");

export default eventPage(resolveEvent, AwardsView);
