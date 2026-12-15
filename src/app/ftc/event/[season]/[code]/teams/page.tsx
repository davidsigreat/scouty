import { eventPage } from "@/components/event/route";
import { TeamsView } from "@/components/event/views";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, TeamsView);
