import { PreviewView } from "@/components/event/PreviewView";
import { eventMetadata, eventPage } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "preview");

export default eventPage(resolveEvent, PreviewView);
