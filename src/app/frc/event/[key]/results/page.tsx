import { eventPage } from "@/components/event/route";
import { QualsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, QualsView);
