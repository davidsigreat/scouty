// Kept out of ui.tsx so client components can import it (ui.tsx pulls in server-only data code).
export function ProgramBadge({ program }: { program: "frc" | "ftc" }) {
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        program === "frc" ? "bg-sky-500/15 text-sky-400" : "bg-orange-500/15 text-orange-400"
      }`}
    >
      {program}
    </span>
  );
}
