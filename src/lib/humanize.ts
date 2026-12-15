/** "autoTowerRobot1" -> "Auto Tower Robot 1", "g206Penalty" -> "G206 Penalty". */
export function humanize(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/(\d)([A-Z])/g, "$1 $2")
    .split(" ")
    .filter(Boolean)
    // A rule number like "g206" stays together; otherwise split "Robot1" -> "Robot 1".
    .map((w) => (/^[a-zA-Z]\d+$/.test(w) ? w : w.replace(/([a-zA-Z])(\d)/g, "$1 $2")))
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .map((w) => ({ Dc: "TeleOp", Np: "NP", Rp: "RP", Opp: "Opponent" })[w] ?? w)
    .join(" ");
}
