import type { NEvent } from "./types";

/** The season to star Worlds teams for at an event. None at Worlds itself, where every team would have one. */
export const starSeason = (ev: NEvent): string | undefined => (["WC", "CD", "CF"].includes(ev.kind.code) ? undefined : ev.seasonLabel);
