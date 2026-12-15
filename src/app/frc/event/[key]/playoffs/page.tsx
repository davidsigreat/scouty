import { eventPage } from "@/components/event/route";
import { PlayoffsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, PlayoffsView);
