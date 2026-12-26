/** Wins, losses and ties (shared by server and browser). */
export type WLT = { wins: number; losses: number; ties: number };

export const wltText = (r: WLT) => `${r.wins}-${r.losses}-${r.ties}`;

/** "83% wins" */
export function winShare(r: WLT): string | undefined {
  const played = r.wins + r.losses + r.ties;
  return played ? `${Math.round((r.wins / played) * 100)}% wins` : undefined;
}

type Played = { level: "qual" | "playoff"; red: unknown[]; blue: unknown[]; surrogates: unknown[]; redScore: number | null; blueScore: number | null };

/**
 * A team's results at one event. Qualification results come from the standings, which already handle
 * disqualifications. Those leave out playoffs and surrogate matches, so both are counted from their scores.
 */
export function eventRecord(ev: { rankings: { team: unknown; record: string | null }[]; matches: Played[] }, team: number): WLT {
  const [wins = 0, losses = 0, ties = 0] = (ev.rankings.find((r) => r.team === team)?.record ?? "").split("-").map(Number);
  const r = { wins, losses, ties };
  for (const m of ev.matches) {
    const red = m.red.includes(team);
    if ((!red && !m.blue.includes(team)) || m.redScore === null || m.blueScore === null) continue;
    if (m.level === "qual" && !m.surrogates.includes(team)) continue;
    const diff = (m.redScore - m.blueScore) * (red ? 1 : -1);
    if (diff > 0) r.wins++;
    else if (diff < 0) r.losses++;
    else r.ties++;
  }
  return r;
}
