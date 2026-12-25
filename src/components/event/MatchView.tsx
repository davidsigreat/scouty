import Link from "@/components/Link";
import { LiveUpdates } from "@/components/LiveUpdates";
import { LocalTime } from "@/components/LocalTime";
import { ShareImage } from "@/components/ShareImage";
import { Suspense } from "react";
import { MatchPrediction } from "@/components/prep/MatchPrediction";
import { TeamAvatar } from "@/components/TeamAvatar";
import { attempt, Card, Empty, Skeleton, TeamLink } from "@/components/ui";
import { eventIdFromHref } from "@/lib/api/format";
import type { Cell, MatchDetail } from "@/lib/event/match";
import { isScored, matchImage } from "@/lib/event/match-card";
import { starSeason } from "@/lib/event/stars";
import type { NEvent } from "@/lib/event/types";
import { versionOf } from "@/lib/event/version";
import { prepSeason } from "@/lib/prep/load";
import { ALLIANCE_SIZE } from "@/lib/prep/predict";
import type { TeamId } from "@/lib/team-id";

const showCell = (v: Cell) => (v === null ? "–" : v === true ? "✓" : v === false ? "✗" : String(v));

function Alliance({
  ev,
  color,
  side,
  won,
  surrogates,
}: {
  ev: NEvent;
  color: "red" | "blue";
  side: MatchDetail["red"];
  won: boolean;
  surrogates: TeamId[];
}) {
  const names = new Map(ev.teams.map((t) => [t.number, t.name]));
  const tone = color === "red" ? "border-red-500/40 bg-red-500/10" : "border-sky-500/40 bg-sky-500/10";
  return (
    <div className={`flex-1 rounded-xl border p-4 ${tone} ${won ? "ring-2 ring-amber-300/60" : ""}`}>
      <div className="flex items-baseline justify-between">
        <span className={`text-xs font-semibold uppercase tracking-wider ${color === "red" ? "text-red-300" : "text-sky-300"}`}>
          {color} alliance {won && <span className="ml-1 text-amber-300">· winner</span>}
        </span>
        <span className="text-4xl font-bold tabular-nums">{side.score ?? "–"}</span>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {side.teams.map((t) => (
          <li key={t} className="flex items-center gap-2">
            <TeamAvatar program={ev.program} number={t} size={28} />
            <TeamLink program={ev.program} number={t} season={starSeason(ev)} className="font-semibold text-neutral-50" />
            <span className="text-neutral-300">{names.get(t)}</span>
            {surrogates.includes(t) && <span className="text-xs text-amber-300">Surrogate</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Before a match is played: how its alliances compare. Past seasons don't get one, since it uses today's stats. */
async function UpcomingPrep({ ev, m }: { ev: NEvent; m: MatchDetail }) {
  const { data: s } = await attempt(prepSeason(ev.program));
  if (!s || ev.seasonLabel < s.label) return null;
  const [red, blue] = [m.red.teams, m.blue.teams];
  return (
    <Card
      title="Match prediction"
      action={
        <Link href={`/${ev.program}/match-prediction?red=${red.join(",")}&blue=${blue.join(",")}`} className="text-xs text-sky-300 hover:underline">
          Try other teams →
        </Link>
      }
    >
      {s.label !== ev.seasonLabel && (
        <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
          These are {s.label} numbers, from a different game. Treat them as a rough guide.
        </p>
      )}
      <MatchPrediction program={ev.program} season={s.label} spread={s.spread} red={red} blue={blue} showChance={!m.prediction} />
    </Card>
  );
}

export function MatchView({ ev, m, slug }: { ev: NEvent; m: MatchDetail; slug: string }) {
  // Previous / next match in event order.
  const idx = ev.matches.findIndex((x) => x.slug === slug);
  const prev = idx > 0 ? ev.matches[idx - 1] : null;
  const next = idx >= 0 && idx < ev.matches.length - 1 ? ev.matches[idx + 1] : null;
  const listed = idx >= 0 ? ev.matches[idx] : null;
  const time = ev.matches[idx]?.time ?? m.time;
  const kind = ev.matches[idx]?.timeKind;
  const surrogates = ev.matches[idx]?.surrogates ?? [];
  const href = (s: string) => `${ev.basePath}/matches/${s}`;

  const size = ALLIANCE_SIZE[ev.program];
  const upcoming = m.red.score === null && m.blue.score === null && m.red.teams.length === size && m.blue.teams.length === size;

  // Bold the higher number in each breakdown row.
  const better = (r: Cell, b: Cell, side: "red" | "blue") =>
    typeof r === "number" && typeof b === "number" && r !== b && (side === "red" ? r > b : b > r);

  return (
    <div className="space-y-5">
      {/* Checks the event and this match's breakdown and videos, so the header's copy stays quiet here. */}
      {ev.live && <LiveUpdates program={ev.program} event={eventIdFromHref(ev.basePath)} match={slug} version={versionOf([ev, m])} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{m.title}</h2>
          {time && (
            <p className="text-sm text-neutral-400">
              {kind === "predicted" ? "Expected " : kind === "scheduled" ? "Scheduled " : ""}
              <LocalTime iso={time} full />
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm">
          {prev && (
            <Link href={href(prev.slug)} className="tap rounded-md bg-white/5 px-2.5 py-1 hover:bg-white/10">
              ← {prev.label}
            </Link>
          )}
          {next && (
            <Link href={href(next.slug)} className="tap rounded-md bg-white/5 px-2.5 py-1 hover:bg-white/10">
              {next.label} →
            </Link>
          )}
          {m.external.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="tap text-neutral-400 hover:underline">
              {l.label} ↗
            </a>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Alliance ev={ev} color="red" side={m.red} won={m.winner === "red"} surrogates={surrogates} />
        <Alliance ev={ev} color="blue" side={m.blue} won={m.winner === "blue"} surrogates={surrogates} />
      </div>
      {surrogates.length > 0 && (
        <p className="text-xs text-neutral-400">This match doesn&apos;t count toward a surrogate team&apos;s ranking.</p>
      )}
      {m.winner === "tie" && <p className="text-center text-sm text-neutral-400">Tie</p>}

      {listed && (
        <ShareImage
          image={matchImage(ev, listed)}
          file={`${eventIdFromHref(ev.basePath)}-${slug}.png`}
          hint={`The link shows a picture of ${isScored(listed) ? "the score" : "this match"} when you post it in Discord or on Chief Delphi.`}
        />
      )}

      {m.prediction && (
        <Card title="Statbotics prediction">
          <div className="space-y-2 text-sm">
            <div className="flex h-3 overflow-hidden rounded-full">
              <div className="bg-red-500/80" style={{ width: `${m.prediction.redWinProb * 100}%` }} />
              <div className="flex-1 bg-sky-500/80" />
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-red-300">
                {(m.prediction.redWinProb * 100).toFixed(0)}% win
                {m.prediction.redScore !== null && ` · predicted ${m.prediction.redScore.toFixed(0)}`}
              </span>
              <span className="text-sky-300">
                {m.prediction.blueScore !== null && `predicted ${m.prediction.blueScore.toFixed(0)} · `}
                {((1 - m.prediction.redWinProb) * 100).toFixed(0)}% win
              </span>
            </div>
          </div>
        </Card>
      )}

      {upcoming && (
        <Suspense fallback={<Skeleton lines={6} />}>
          <UpcomingPrep ev={ev} m={m} />
        </Suspense>
      )}

      {m.videos.some((v) => v.youtubeId) && (
        <Card title="Video">
          <div className="grid gap-3 lg:grid-cols-2">
            {m.videos
              .filter((v) => v.youtubeId)
              .map((v) => (
                <div key={v.url} className="aspect-video overflow-hidden rounded-lg bg-black">
                  <iframe
                    className="h-full w-full"
                    src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`}
                    title={`${m.title} video`}
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ))}
          </div>
        </Card>
      )}

      <Card title="Score breakdown">
        {m.breakdown.length ? (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wider">
                  <th className="border-b border-white/10 px-2 py-2 text-right font-medium text-red-300">Red</th>
                  <th className="border-b border-white/10 px-2 py-2 text-center font-medium text-neutral-400" />
                  <th className="border-b border-white/10 px-2 py-2 text-left font-medium text-sky-300">Blue</th>
                </tr>
              </thead>
              <tbody>
                {m.breakdown.map((row) => (
                  <tr key={row.label} className="hover:bg-white/[0.03]">
                    <td
                      className={`w-1/3 border-b border-white/5 bg-red-500/[0.05] px-2 py-1 text-right tabular-nums ${better(row.red, row.blue, "red") ? "font-bold text-red-200" : "text-neutral-300"}`}
                    >
                      {showCell(row.red)}
                    </td>
                    <td className="border-b border-white/5 px-3 py-1 text-center text-neutral-400">{row.label}</td>
                    <td
                      className={`w-1/3 border-b border-white/5 bg-sky-500/[0.05] px-2 py-1 tabular-nums ${better(row.red, row.blue, "blue") ? "font-bold text-sky-200" : "text-neutral-300"}`}
                    >
                      {showCell(row.blue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No score breakdown for this match{m.red.score === null ? " yet" : ""}.</Empty>
        )}
      </Card>
    </div>
  );
}
