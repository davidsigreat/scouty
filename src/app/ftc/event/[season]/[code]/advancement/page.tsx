import { AdvancementView } from "@/components/event/AdvancementView";
import { eventPage } from "@/components/event/route";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, AdvancementView);
