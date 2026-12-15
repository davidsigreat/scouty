/** Marks a team playing a match that doesn't count toward its own ranking. */
export function SurrogateMark() {
  return (
    <sup title="Surrogate: this match doesn't count toward this team's ranking" className="ml-0.5 cursor-help text-[10px] font-bold text-amber-300">
      <span aria-hidden>S</span>
      <span className="sr-only"> (surrogate)</span>
    </sup>
  );
}

/** Under a match list, since phones can't hover over the mark. */
export function SurrogateNote() {
  return (
    <p className="mt-2 text-xs text-neutral-400">
      <span className="font-bold text-amber-300">S</span> = surrogate: the match doesn&apos;t count toward that team&apos;s ranking.
    </p>
  );
}
