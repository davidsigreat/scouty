import { PredictionView } from "@/components/prep/PredictionView";
import { eventMetadata, eventPage } from "@/components/event/route";
import { fallbackTitle, resolveEvent } from "../resolve";

export const generateMetadata = eventMetadata(resolveEvent, fallbackTitle, "prediction");

export default eventPage(resolveEvent, PredictionView);
