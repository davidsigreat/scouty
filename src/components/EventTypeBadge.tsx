// Kept out of ui.tsx so client components can import it (ui.tsx pulls in server-only data code).
import type { EventKind } from "@/lib/events/kind";

const KIND_TONE: Record<EventKind["tone"], string> = {
  meet: "bg-emerald-500/15 text-emerald-300",
  practice: "bg-violet-500/15 text-violet-300",
  qualifier: "bg-sky-500/15 text-sky-300",
  champs: "bg-amber-400/15 text-amber-300",
  other: "bg-white/10 text-neutral-300",
};

/** Event type as a short code ("LM", "QL", "CH"); `full` adds the name next to it. */
export function EventTypeBadge({ kind, full = false }: { kind: EventKind; full?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={kind.label}>
      <span className={`inline-block min-w-7 rounded px-1.5 py-0.5 text-center text-[10px] font-bold tracking-wider ${KIND_TONE[kind.tone]}`}>{kind.code}</span>
      {full ? <span>{kind.label}</span> : <span className="sr-only">{kind.label}</span>}
    </span>
  );
}
