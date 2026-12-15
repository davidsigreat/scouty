import { teamNumberOf, type TeamId } from "@/lib/team-id";
import Link from "next/link";
import type { ReactNode } from "react";
import { SurrogateMark, SurrogateNote } from "./Surrogate";
import { Empty, type Program } from "./ui";

export type MatchRow = {
  key: string;
  label: string;
  note?: string;
  href?: string;
  /** Section heading; a header row is drawn whenever it changes ("Qualifications", "Finals", ...). */
  group?: string;
  red: TeamId[];
  blue: TeamId[];
  surrogates?: TeamId[];
  redScore: number | null;
  blueScore: number | null;
  /** Bonus ranking points earned, in `bonusLabels` order. */
  redBonus?: boolean[] | null;
  blueBonus?: boolean[] | null;
};

const TONE = {
  red: { won: "bg-red-600/75 text-white", lost: "bg-red-950/60 text-neutral-300" },
  blue: { won: "bg-blue-600/75 text-white", lost: "bg-blue-950/60 text-neutral-300" },
};

/**
 * Match results shared by FRC and FTC: each alliance is a colored block that lights up when it
 * won, scores sit in matching chips on the right. `highlight` underlines one team.
 */
export function MatchTable({
  program,
  matches,
  highlight,
  bonusLabels = [],
  empty = "No matches scheduled yet.",
}: {
  program: Program;
  matches: MatchRow[];
  highlight?: number;
  /** Names of the season's bonus RPs, shown as dots on each score. */
  bonusLabels?: string[];
  empty?: string;
}) {
  if (!matches.length) return <Empty>{empty}</Empty>;

  const rows: ReactNode[] = [];
  let group: string | undefined;
  for (const m of matches) {
    if (m.group && m.group !== group) {
      group = m.group;
      rows.push(
        <tr key={`g:${group}`}>
          <th colSpan={4} className="rounded-md bg-white/[0.06] py-1 text-center text-xs font-semibold uppercase tracking-wider text-neutral-300">
            {group}
          </th>
        </tr>,
      );
    }
    rows.push(<Row key={m.key} program={program} m={m} highlight={highlight} bonusLabels={bonusLabels} />);
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-max border-separate border-spacing-y-0.5 text-sm">
        <tbody>{rows}</tbody>
      </table>
      {matches.some((m) => m.surrogates?.length) && <SurrogateNote />}
    </div>
  );
}

function Row({ program, m, highlight, bonusLabels }: { program: Program; m: MatchRow; highlight?: number; bonusLabels: string[] }) {
  const played = m.redScore !== null && m.blueScore !== null;
  const redWon = played && m.redScore! > m.blueScore!;
  const blueWon = played && m.blueScore! > m.redScore!;
  const onRed = highlight !== undefined && m.red.includes(highlight);
  const onBlue = highlight !== undefined && m.blue.includes(highlight);

  const side = (color: "red" | "blue", teams: TeamId[], won: boolean) => (
    <td className={`px-2 py-1 ${won ? TONE[color].won : TONE[color].lost} ${color === "red" ? "rounded-l-md" : "rounded-r-md"}`}>
      <div className="flex justify-around gap-3 tabular-nums">
        {teams.map((n) => (
          <span key={n} className="whitespace-nowrap">
            <Link
              href={`/${program}/team/${teamNumberOf(n)}`}
              className={`hover:underline ${n === highlight ? "font-bold underline underline-offset-2" : won ? "font-semibold" : ""}`}
            >
              {n}
            </Link>
            {m.surrogates?.includes(n) && <SurrogateMark />}
          </span>
        ))}
      </div>
    </td>
  );
  const score = (v: number | null, color: "red" | "blue", won: boolean, mine: boolean, bonus?: boolean[] | null) => {
    const dots = played && bonus && bonus.length === bonusLabels.length ? bonus : null;
    return (
      <span
        className={`group relative inline-block w-12 rounded-md py-1 text-center tabular-nums ${won ? `${TONE[color].won} font-bold` : TONE[color].lost}`}
      >
        {dots && (
          <>
            {/* Bonus RPs: filled dot = earned. */}
            <span className="absolute left-1 top-0.5 flex gap-px" aria-label={`${dots.filter(Boolean).length} of ${dots.length} bonus RPs`}>
              {dots.map((got, i) => (
                <span key={i} className={`h-1 w-1 rounded-full ${got ? "bg-white" : "border border-white/50"}`} />
              ))}
            </span>
            <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-1 hidden whitespace-nowrap rounded-md border border-white/15 bg-neutral-900 px-2 py-1 text-left text-xs font-normal text-neutral-200 shadow-lg group-hover:block">
              {bonusLabels.map((label, i) => (
                <span key={label} className={`flex items-center gap-1.5 ${dots[i] ? "" : "text-neutral-500"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${dots[i] ? "bg-white" : "border border-neutral-500"}`} />
                  {label}
                </span>
              ))}
            </span>
          </>
        )}
        <span className={mine ? "underline underline-offset-2" : ""}>{v ?? "–"}</span>
      </span>
    );
  };

  return (
    <tr>
      <td className="w-20 whitespace-nowrap px-2 py-1 text-center">
        {m.href ? (
          <Link href={m.href} className="font-medium text-neutral-200 hover:text-sky-300 hover:underline" title="Match details">
            {m.label}
          </Link>
        ) : (
          <span className="font-medium text-neutral-200">{m.label}</span>
        )}
        {m.note && <div className="text-[11px] leading-tight text-neutral-500">{m.note}</div>}
      </td>
      {side("red", m.red, redWon)}
      {side("blue", m.blue, blueWon)}
      <td className="w-px whitespace-nowrap pl-1.5 text-right">
        <span className="inline-flex gap-1">
          {score(m.redScore, "red", redWon, onRed, m.redBonus)}
          {score(m.blueScore, "blue", blueWon, onBlue, m.blueBonus)}
        </span>
      </td>
    </tr>
  );
}
