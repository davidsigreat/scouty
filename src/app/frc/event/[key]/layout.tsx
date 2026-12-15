import { eventLayout, eventMetadata } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "./resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle);

export default eventLayout(resolveEvent);
