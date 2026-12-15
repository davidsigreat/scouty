import { PredictionView } from "@/components/prep/PredictionView";
import { eventPage } from "@/components/event/route";
import { resolveEvent } from "../resolve";

export default eventPage(resolveEvent, PredictionView);
