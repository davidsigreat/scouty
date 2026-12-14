import { Empty, Table, Td, TeamLink, Th, type Program } from "./ui";

export type MatchRow = {
  key: string;
  label: string;
  playoff: boolean;
  red: number[];
  blue: number[];
  redScore: number | null;
  blueScore: number | null;
};

/** Results/schedule table shared by FRC and FTC event pages. `highlight` bolds one team (team pages). */
export function MatchTable({
  program,
  matches,
  highlight,
}: {
  program: Program;
  matches: MatchRow[];
  names?: Record<number, string>;
  highlight?: number;
}) {
  if (!matches.length) return <Empty>No matches scheduled yet.</Empty>;

  const quals = matches.filter((m) => !m.playoff);
  const playoffs = matches.filter((m) => m.playoff);

  const teams = (list: number[], color: string) => (
    <span className="inline-flex gap-2">
      {list.map((n) => (
        <TeamLink key={n} program={program} number={n} className={n === highlight ? `font-bold underline ${color}` : color} />
      ))}
    </span>
  );

  const section = (title: string, rows: MatchRow[]) =>
    rows.length > 0 && (
      <>
        <tr>
          <td colSpan={5} className="pt-4 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">
            {title}
          </td>
        </tr>
        {rows.map((m) => {
          const played = m.redScore !== null && m.blueScore !== null;
          const redWin = played && m.redScore! > m.blueScore!;
          const blueWin = played && m.blueScore! > m.redScore!;
          return (
            <tr key={m.key} className="hover:bg-white/[0.03]">
              <Td className="font-medium text-neutral-300">{m.label}</Td>
              <Td className="bg-red-500/[0.06]">{teams(m.red, "text-red-300")}</Td>
              <Td right className={`bg-red-500/[0.06] ${redWin ? "font-bold text-red-200" : "text-neutral-400"}`}>
                {played ? m.redScore : "–"}
              </Td>
              <Td right className={`bg-sky-500/[0.06] ${blueWin ? "font-bold text-sky-200" : "text-neutral-400"}`}>
                {played ? m.blueScore : "–"}
              </Td>
              <Td className="bg-sky-500/[0.06]">{teams(m.blue, "text-sky-300")}</Td>
            </tr>
          );
        })}
      </>
    );

  return (
    <Table>
      <thead>
        <tr>
          <Th>Match</Th>
          <Th>Red</Th>
          <Th right>Red</Th>
          <Th right>Blue</Th>
          <Th>Blue</Th>
        </tr>
      </thead>
      <tbody>
        {section("Qualifications", quals)}
        {section("Playoffs", playoffs)}
      </tbody>
    </Table>
  );
}
