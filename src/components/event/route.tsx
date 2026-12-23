import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { attempt, DataError, Skeleton } from "@/components/ui";
import { dateRange } from "@/lib/format";
import { sharing } from "@/lib/og";
import { saveOnlyIfWorthIt } from "@/lib/event/save";
import { eventTabs } from "@/lib/event/tabs";
import type { NEvent } from "@/lib/event/types";
import { EventHeader } from "./EventHeader";
import { AboutView } from "./views";

/**
 * Factories for the event layout and its tab pages. Every tab loads the same cached `NEvent`
 * (one upstream fetch per event, shared by all tabs), so switching tabs is cheap.
 *
 * `resolve` turns route params into an event; it returns null for invalid params (never calls
 * notFound itself, because `attempt` would swallow that).
 */
type Resolve<P> = (params: P) => Promise<NEvent | null>;
type View = (props: { ev: NEvent }) => ReactNode;

export function eventMetadata<P>(resolve: Resolve<P>, fallback: (p: P) => string) {
  return async function generateMetadata({ params }: { params: Promise<P> }): Promise<Metadata> {
    const p = await params;
    const res = await attempt(resolve(p));
    const ev = res.data;
    if (!ev) {
      await io(); // don't save a page without its title
      return { title: fallback(p) };
    }
    return {
      title: ev.name,
      description: `${dateRange(ev.start, ev.end)}${ev.location ? ` · ${ev.location}` : ""}. ${ev.program.toUpperCase()} results, rankings, awards and teams.`,
      // "/frc/event/2026hiho" -> "/og/event/frc/2026hiho"
      ...sharing(ev.basePath.replace(/^\/(frc|ftc)\/event\//, "/og/event/$1/"), ev.name),
    };
  };
}

export function eventLayout<P>(resolve: Resolve<P>) {
  async function Header({ params }: { params: Promise<P> }) {
    const res = await attempt(params.then(resolve));
    if (res.error) {
      await io(); // don't save a page without its header
      return null; // the tab page shows the error
    }
    await saveOnlyIfWorthIt(res.data);
    if (!res.data) notFound();
    return <EventHeader ev={res.data} />;
  }
  return function EventLayout({ children, params }: { children: ReactNode; params: Promise<P> }) {
    return (
      <div className="space-y-5">
        <Suspense fallback={<HeaderSkeleton />}>
          <Header params={params} />
        </Suspense>
        {children}
      </div>
    );
  };
}

export function eventPage<P>(resolve: Resolve<P>, View: View) {
  async function Body({ params }: { params: Promise<P> }) {
    const res = await attempt(params.then(resolve));
    if (res.error) return <DataError error={res.error} />;
    await saveOnlyIfWorthIt(res.data);
    if (!res.data) notFound();
    // An event with no tabs shows the same note at every address.
    if (!eventTabs(res.data).length) return <AboutView ev={res.data} />;
    return <View ev={res.data} />;
  }
  return function EventTabPage({ params }: { params: Promise<P> }) {
    return (
      <Suspense fallback={<Skeleton lines={10} />}>
        <Body params={params} />
      </Suspense>
    );
  };
}

function HeaderSkeleton() {
  return (
    <div className="animate-pulse space-y-2">
      <div className="h-4 w-40 rounded bg-white/10" />
      <div className="h-8 w-2/3 rounded bg-white/10" />
      <div className="h-4 w-1/2 rounded bg-white/5" />
      <div className="h-9 rounded bg-white/5" />
    </div>
  );
}
