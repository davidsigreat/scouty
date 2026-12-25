import { AddEventToCalendar } from "@/components/AddToCalendar";
import { Facts } from "@/components/Facts";
import { eventFacts } from "@/lib/jsonld";
import { BigFlags } from "@/components/Place";
import { splitPlace } from "@/lib/flags/place";
import Link from "@/components/Link";
import { EventTypeBadge } from "@/components/EventTypeBadge";
import { LiveUpdates } from "@/components/LiveUpdates";
import { LiveBadge, ProgramBadge } from "@/components/ui";
import { dateRange } from "@/lib/format";
import { eventTabs } from "@/lib/event/tabs";
import { teamsToPlay } from "@/lib/event/to-play";
import type { NEvent } from "@/lib/event/types";
import { versionOf } from "@/lib/event/version";
import { eventIdFromHref } from "@/lib/api/format";
import { MyNextMatches } from "@/components/teams/NextMatch";
import { EventTabs } from "./EventTabs";

export function EventHeader({ ev }: { ev: NEvent }) {
  const tabs = eventTabs(ev);
  const where = splitPlace(ev.location);
  const toPlay = teamsToPlay(ev);
  return (
    <header className="space-y-3">
      <Facts of={(site) => eventFacts(site, ev)} />
      {ev.live && <LiveUpdates program={ev.program} event={eventIdFromHref(ev.basePath)} version={versionOf(ev)} />}
      <div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-400">
          <ProgramBadge program={ev.program} />
          <Link href={ev.seasonHref} className="tap-text hover:underline">
            {ev.seasonLabel}
          </Link>
          <EventTypeBadge kind={ev.kind} full />
          {ev.week && <span>· {ev.week}</span>}
          {ev.live && <LiveBadge />}
        </div>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{ev.name}</h1>
        <div className="my-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <BigFlags flags={where.flags} />
          <p className="min-w-0 flex-1 basis-40 text-neutral-400">
            {dateRange(ev.start, ev.end)}
            {where.text && ` · ${where.text}`}
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm pointer-coarse:mt-1 pointer-coarse:gap-y-0">
          {!ev.over && <AddEventToCalendar event={{ path: ev.basePath, name: ev.name, start: ev.start, end: ev.end, where: ev.location }} />}
          {ev.streams.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="tap text-sky-300 hover:underline">
              Watch on {s.label} ↗
            </a>
          ))}
          {ev.external.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="tap text-neutral-400 hover:underline">
              {l.label} ↗
            </a>
          ))}
        </div>
      </div>
      {toPlay.length > 0 && <MyNextMatches program={ev.program} event={eventIdFromHref(ev.basePath)} teams={toPlay} />}
      {tabs.length > 0 && <EventTabs basePath={ev.basePath} tabs={tabs} />}
    </header>
  );
}
