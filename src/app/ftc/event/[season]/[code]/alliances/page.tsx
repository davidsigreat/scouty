import { PicksView } from "@/components/prep/PicksView";
import { eventPage } from "@/components/event/route";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, PicksView);
