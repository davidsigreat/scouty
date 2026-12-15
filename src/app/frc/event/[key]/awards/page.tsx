import { eventPage } from "@/components/event/route";
import { AwardsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, AwardsView);
