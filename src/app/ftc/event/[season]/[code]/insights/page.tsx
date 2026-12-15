import { eventPage } from "@/components/event/route";
import { InsightsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, InsightsView);
