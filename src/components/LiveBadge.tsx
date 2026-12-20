// Kept out of ui.tsx so client components can import them (ui.tsx pulls in server-only data code).
export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" /> Live
    </span>
  );
}

/** The event is over, but its results aren't up. Some events score offline and upload days later. */
export function ResultsPendingBadge() {
  return (
    <span className="inline-block whitespace-nowrap rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">Results pending</span>
  );
}
