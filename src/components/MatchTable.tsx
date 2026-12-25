"use client";

import { teamNumberOf, type TeamId } from "@/lib/team-id";
import Link from "@/components/Link";
import { useState, type ReactNode } from "react";
import { LocalTime } from "./LocalTime";
import { SurrogateMark, SurrogateNote } from "./Surrogate";

type Program = "frc" | "ftc";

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
  /** When an unplayed match is expected to start (ISO). */
  time?: string;
};

const TONE = {
  red: { won: "bg-red-600/75 text-white", lost: "bg-red-950/60 text-neutral-300" },
  blue: { won: "bg-blue-600/75 text-white", lost: "bg-blue-950/60 text-neutral-300" },
};

/**
 * Match results shared by FRC and FTC: each alliance is a colored block that lights up when it
 * won, scores sit in matching chips on the right. `highlight` underlines one team, and `also` a second. Phones are too
 * narrow for that, so there the alliances stack, each with its score beside it.
 *
 * It runs in the browser so the page carries only the rows' data, not a second copy of the markup.
 * A page can hold hundreds of rows, so the longer styles are `match-*` classes in globals.css.
 */
export function MatchTable({
  program,
  matches,
  highlight,
  also,
  bonusLabels = [],
  empty = "No matches scheduled yet.",
}: {
  program: Program;
  matches: MatchRow[];
  highlight?: number;
  also?: number;
  /** Names of the season's bonus RPs, shown as dots on each score. */
  bonusLabels?: string[];
  empty?: string;
}) {
  if (!matches.length) return <p className="text-sm text-neutral-500">{empty}</p>;

  const rows: ReactNode[] = [];
  let group: string | undefined;
  for (const m of matches) {
    if (m.group && m.group !== group) {
      group = m.group;
      rows.push(
        <tr key={`g:${group}`} className="max-sm:block">
          <th colSpan={4} className="max-sm:my-2 max-sm:block rounded-md bg-white/[0.06] py-1 text-center text-xs font-semibold uppercase tracking-wider text-neutral-300">
            {group}
          </th>
        </tr>,
      );
    }
    rows.push(<Row key={m.key} program={program} m={m} highlight={highlight} also={also} bonusLabels={bonusLabels} />);
  }

  return (
    <div className="sm:overflow-x-auto">
      <table className="w-full border-separate border-spacing-y-0.5 text-sm max-sm:block sm:min-w-max">
        <tbody className="max-sm:block">{rows}</tbody>
      </table>
      {matches.some((m) => m.surrogates?.length) && <SurrogateNote />}
    </div>
  );
}

function Row({ program, m, highlight, also, bonusLabels }: { program: Program; m: MatchRow; highlight?: number; also?: number; bonusLabels: string[] }) {
  const played = m.redScore !== null && m.blueScore !== null;
  const redWon = played && m.redScore! > m.blueScore!;
  const blueWon = played && m.blueScore! > m.redScore!;
  const onRed = highlight !== undefined && m.red.includes(highlight);
  const onBlue = highlight !== undefined && m.blue.includes(highlight);

  const side = (color: "red" | "blue", teams: TeamId[], won: boolean) => (
    <td className={`match-side ${color === "red" ? "match-side-red" : "match-side-blue"} ${won ? TONE[color].won : TONE[color].lost}`}>
      <div className="match-teams">
        {teams.map((n) => (
          <span key={n}>
            <Link
              href={`/${program}/team/${teamNumberOf(n)}`}
              className={`hover:underline ${n === highlight || n === also ? "font-bold underline underline-offset-2" : won ? "font-semibold" : ""}`}
            >
              {n}
            </Link>
            {m.surrogates?.includes(n) && <SurrogateMark />}
          </span>
        ))}
      </div>
    </td>
  );
  return (
    <tr className="match-row">
      <td className="match-name">
        {m.href ? (
          <Link href={m.href} className="font-medium text-neutral-200 hover:text-sky-300 hover:underline" title="Match details">
            {m.label}
          </Link>
        ) : (
          <span className="font-medium text-neutral-200">{m.label}</span>
        )}
        {m.time && <LocalTime iso={m.time} className="block text-[11px] leading-tight text-neutral-400 max-sm:whitespace-normal" />}
        {m.note && <div className="whitespace-normal text-[11px] leading-tight text-neutral-500">{m.note}</div>}
      </td>
      {side("red", m.red, redWon)}
      {side("blue", m.blue, blueWon)}
      <td className="match-scores">
        <span>
          <Score v={m.redScore} color="red" won={redWon} mine={onRed} bonus={played ? m.redBonus : null} bonusLabels={bonusLabels} />
          <Score v={m.blueScore} color="blue" won={blueWon} mine={onBlue} bonus={played ? m.blueBonus : null} bonusLabels={bonusLabels} />
        </span>
      </td>
    </tr>
  );
}

function Score({ v, color, won, mine, bonus, bonusLabels }: { v: number | null; color: "red" | "blue"; won: boolean; mine: boolean; bonus?: boolean[] | null; bonusLabels: string[] }) {
  // The box naming the bonus RPs is added on hover: in the page's HTML it would be a third of the table.
  const [hovered, setHovered] = useState(false);
  const dots = bonus && bonus.length === bonusLabels.length ? bonus : null;
  return (
    <span className={`group match-score ${won ? `${TONE[color].won} font-bold` : TONE[color].lost}`} onPointerEnter={dots ? () => setHovered(true) : undefined}>
      {dots && (
        <>
          {/* Bonus RPs: filled dot = earned. */}
          <span className="match-bonus" aria-label={`${dots.filter(Boolean).length} of ${dots.length} bonus RPs`}>
            {dots.map((got, i) => (
              <i key={i} className={got ? "bg-white" : "border border-white/50"} />
            ))}
          </span>
          {hovered && (
            <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-1 hidden whitespace-nowrap rounded-md border border-white/15 bg-neutral-900 px-2 py-1 text-left text-xs font-normal text-neutral-200 shadow-lg group-hover:block">
              {bonusLabels.map((label, i) => (
                <span key={label} className={`flex items-center gap-1.5 ${dots[i] ? "" : "text-neutral-500"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${dots[i] ? "bg-white" : "border border-neutral-500"}`} />
                  {label}
                </span>
              ))}
            </span>
          )}
        </>
      )}
      <span className={mine ? "underline underline-offset-2" : undefined}>{v ?? "–"}</span>
    </span>
  );
}
