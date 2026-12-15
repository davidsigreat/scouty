import Link from "next/link";

const TONE = {
  all: "bg-white/15 text-neutral-50",
  frc: "bg-sky-500/20 text-sky-200",
  ftc: "bg-orange-500/20 text-orange-200",
};

/** FRC and FTC together, or one of them. Each choice is a link, so the filters live in the address. */
export function ProgramPicker({ value, hrefs }: { value: "" | "frc" | "ftc"; hrefs: Record<"all" | "frc" | "ftc", string> }) {
  return (
    <nav aria-label="Program" className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5 text-sm">
      {(["all", "frc", "ftc"] as const).map((p) => {
        const on = (value || "all") === p;
        return (
          <Link
            key={p}
            href={hrefs[p]}
            scroll={false}
            aria-current={on ? "true" : undefined}
            className={`tap rounded-md px-3.5 py-1 font-medium ${on ? TONE[p] : "text-neutral-400 hover:text-neutral-100"}`}
          >
            {p === "all" ? "Both" : p.toUpperCase()}
          </Link>
        );
      })}
    </nav>
  );
}
