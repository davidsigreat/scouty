import Link from "@/components/Link";
import { TeamAvatar } from "@/components/TeamAvatar";
import { TeamLink } from "@/components/ui";
import { CARD_H, CARD_W, type Bracket, type BracketSeries } from "@/lib/event/bracket";
import type { Program } from "@/lib/event/types";

const HEAD_H = 24;
const ROW_H = (CARD_H - HEAD_H) / 2;
const rowCenter = (side: number) => HEAD_H + ROW_H * side + ROW_H / 2;

function SeriesCard({ s, program, basePath }: { s: BracketSeries; program: Program; basePath: string }) {
  const seeds = s.sides.map((x) => (x.seed ? `#${x.seed}` : "?"));
  return (
    <div
      className="absolute overflow-hidden rounded-md border border-white/15 bg-neutral-900 text-[13px] shadow"
      style={{ left: s.x, top: s.y, width: CARD_W, height: CARD_H }}
    >
      <div className="flex items-center justify-between bg-white/[0.06] px-2" style={{ height: HEAD_H }}>
        <Link href={`${basePath}/matches/${s.slug}`} className="font-semibold text-neutral-100 hover:text-sky-300 hover:underline">
          {s.label}
        </Link>
        <span className="text-xs text-neutral-400">
          {seeds[0]} vs {seeds[1]}
        </span>
      </div>
      {s.sides.map((side, i) => {
        const won = s.winner === i;
        const lost = s.winner !== null && !won;
        const color = i === 0 ? "red" : "blue";
        const bg = won
          ? color === "red"
            ? "bg-red-600/70"
            : "bg-blue-600/70"
          : color === "red"
            ? "bg-red-900/30"
            : "bg-blue-900/30";
        return (
          <div
            key={i}
            className={`flex items-center gap-2 px-2 ${bg} ${lost ? "opacity-60" : ""} ${won ? "font-bold" : ""}`}
            style={{ height: ROW_H }}
          >
            {side.captain !== null && <TeamAvatar program={program} number={side.captain} size={18} />}
            <span className="flex flex-1 gap-2 tabular-nums">
              {side.teams.map((t) => (
                <TeamLink key={t} program={program} number={t} className="text-neutral-50" />
              ))}
            </span>
            <span className="flex gap-1.5 tabular-nums text-neutral-50">
              {side.scores.length ? side.scores.map((sc, j) => <span key={j}>{sc ?? "–"}</span>) : <span className="text-neutral-400">–</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function BracketView({ bracket, program, basePath }: { bracket: Bracket; program: Program; basePath: string }) {
  const byId = new Map(bracket.series.map((s) => [s.id, s]));
  const pad = 4;

  const paths = bracket.links.map(({ from, to }) => {
    const a = byId.get(from)!;
    const b = byId.get(to)!;
    const winnerSide = a.winner ?? 0;
    const allianceId = a.sides[winnerSide].allianceId;
    const toSide = Math.max(0, b.sides.findIndex((x) => x.allianceId === allianceId));
    const x1 = a.x + CARD_W;
    const y1 = a.y + rowCenter(winnerSide);
    const x2 = b.x;
    const y2 = b.y + rowCenter(toSide);
    const mid = x1 + Math.min(22, (x2 - x1) / 2);
    return {
      key: `${from}-${to}`,
      d: `M${x1} ${y1} H${mid} V${y2} H${x2}`,
      color: winnerSide === 0 ? "#dc2626" : "#2563eb",
    };
  });

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="relative" style={{ width: bracket.width + pad, height: bracket.height + pad }}>
        <svg className="pointer-events-none absolute inset-0" width={bracket.width + pad} height={bracket.height + pad} aria-hidden>
          {paths.map((p) => (
            <path key={p.key} d={p.d} fill="none" stroke={p.color} strokeOpacity={0.8} strokeWidth={2} />
          ))}
        </svg>
        {bracket.labels.map((l) =>
          l.heading ? (
            <div key={`h-${l.text}`} className="absolute text-base font-semibold text-neutral-100" style={{ left: l.x, top: l.y }}>
              {l.text}
            </div>
          ) : (
            <div
              key={`${l.x}-${l.y}-${l.text}`}
              className="absolute text-center text-xs font-medium uppercase tracking-wider text-neutral-400"
              style={{ left: l.x, top: l.y, width: CARD_W }}
            >
              {l.text}
            </div>
          ),
        )}
        {bracket.series.map((s) => (
          <SeriesCard key={s.id} s={s} program={program} basePath={basePath} />
        ))}
      </div>
    </div>
  );
}
