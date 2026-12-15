import { PreviewView } from "@/components/event/PreviewView";
import { eventPage } from "@/components/event/route";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, PreviewView);
