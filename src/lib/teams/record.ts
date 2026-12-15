/** Wins, losses and ties (shared by server and browser). */
export type WLT = { wins: number; losses: number; ties: number };

export const wltText = (r: WLT) => `${r.wins}-${r.losses}-${r.ties}`;

/** "83% wins" */
export function winShare(r: WLT): string | undefined {
  const played = r.wins + r.losses + r.ties;
  return played ? `${Math.round((r.wins / played) * 100)}% wins` : undefined;
}
