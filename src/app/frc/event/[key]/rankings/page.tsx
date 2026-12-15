import { eventPage } from "@/components/event/route";
import { RankingsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, RankingsView);
