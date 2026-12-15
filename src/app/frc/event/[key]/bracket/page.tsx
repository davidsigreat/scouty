import { eventPage } from "@/components/event/route";
import { BracketTab } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, BracketTab);
