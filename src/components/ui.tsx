import { winShare, wltText, type WLT } from "@/lib/teams/record";
import { teamNumberOf, type TeamId } from "@/lib/team-id";
import Link from "next/link";
import type { ReactNode } from "react";
import { WorldsStar } from "@/components/worlds/WorldsStar";
import { MissingFtcKeyError } from "@/lib/ftc-official";
import { MissingTbaKeyError } from "@/lib/tba";
import { UpstreamError } from "@/lib/http";

export type Program = "frc" | "ftc";

export { ProgramBadge } from "./ProgramBadge";

export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" /> Live
    </span>
  );
}

export function Card({ title, children, action }: { title?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-400">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-lg bg-white/[0.04] px-3 py-2">
      <div className="text-xs text-neutral-400">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-neutral-500">{sub}</div>}
    </div>
  );
}

/** A season's wins, losses and ties. Full width on phones, where the stats sit two to a row. */
export function RecordStat({ record, loading = false }: { record: WLT | null; loading?: boolean }) {
  return (
    <div className="col-span-full sm:col-span-1">
      <Stat label="Record (W-L-T)" value={record ? wltText(record) : loading ? "…" : "–"} sub={record ? winShare(record) : undefined} />
    </div>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-max border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, right, pin }: { children?: ReactNode; right?: boolean; /** Stay in view while the table scrolls sideways. */ pin?: boolean }) {
  return (
    <th
      className={`border-b border-white/10 px-2 py-2 text-xs font-medium uppercase tracking-wider text-neutral-400 ${
        right ? "text-right" : "text-left"
      } ${pin ? "pin-left" : ""}`}
    >
      {children}
    </th>
  );
}

/** `pin`: stay in view while the table scrolls sideways. Long names are cut short on phones, to leave room. */
export function Td({ children, right, pin, className = "" }: { children?: ReactNode; right?: boolean; pin?: boolean; className?: string }) {
  return (
    <td className={`border-b border-white/5 px-2 py-1.5 ${right ? "text-right tabular-nums" : ""} ${pin ? "pin-left max-w-40 truncate sm:max-w-none" : ""} ${className}`}>
      {children}
    </td>
  );
}

export function TeamLink({
  program,
  number,
  children,
  className = "text-sky-300",
  season,
}: {
  program: Program;
  number: TeamId;
  /** Set to put a star before teams that earned a Worlds spot that season. */
  season?: number | string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <>
      {season !== undefined && <WorldsStar program={program} season={season} team={number} />}
      <Link href={`/${program}/team/${teamNumberOf(number)}`} className={`${className} hover:underline`}>
        {children ?? number}
      </Link>
    </>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-neutral-500">{children}</p>;
}

export function Skeleton({ lines = 6 }: { lines?: number }) {
  return (
    <div className="animate-pulse space-y-2">
      <div className="h-8 w-1/2 rounded bg-white/10" />
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-4 rounded bg-white/5" />
      ))}
    </div>
  );
}

/** A serializable description of a failed data call (safe to return from cached functions). */
export type DataErr = { kind: "tba-key" | "ftc-key" | "upstream"; message: string };

export function toDataErr(error: unknown): DataErr {
  // Errors thrown inside "use cache" functions lose their class when they cross the cache
  // boundary, so match on the message as well as the type.
  const message = error instanceof Error ? error.message : "";
  if (error instanceof MissingTbaKeyError || message.includes("TBA_API_KEY")) {
    return { kind: "tba-key", message: "TBA_API_KEY is not set" };
  }
  if (error instanceof MissingFtcKeyError) return { kind: "ftc-key", message };
  // Production builds replace messages from cached server code with a generic Next.js notice;
  // never show that to visitors.
  const redacted = !message || message.startsWith("An error occurred in the Server Components render");
  if (error instanceof UpstreamError || !redacted) return { kind: "upstream", message };
  return { kind: "upstream", message: "A data source didn't respond" };
}

/** Friendly message for upstream API failures. */
export function DataError({ error }: { error: DataErr }) {
  if (error.kind === "tba-key") {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <p className="font-semibold">FRC data needs a Blue Alliance API key.</p>
        <p className="mt-1 text-amber-200/80">
          Create a free read key on your{" "}
          <a className="underline" href="https://www.thebluealliance.com/account" target="_blank" rel="noreferrer">
            TBA account page
          </a>
          , then set <code className="rounded bg-black/30 px-1">TBA_API_KEY</code> in <code>.env.local</code> (local)
          or in the Vercel project&apos;s Environment Variables.
        </p>
      </div>
    );
  }
  if (error.kind === "ftc-key") {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
        <p className="font-semibold">FTC Worlds spots need a <i>FIRST</i> API key.</p>
        <p className="mt-1 text-amber-200/80">
          Get a free one from the{" "}
          <a className="underline" href="https://ftc-events.firstinspires.org/services/API" target="_blank" rel="noreferrer">
            FTC Events API page
          </a>
          , then set <code className="rounded bg-black/30 px-1">FTC_API_USERNAME</code> and <code className="rounded bg-black/30 px-1">FTC_API_KEY</code> in{" "}
          <code>.env.local</code> (local) or in the Vercel project&apos;s Environment Variables.
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
      <p className="font-semibold">Couldn&apos;t load data</p>
      <p className="mt-1 text-red-200/80">{error.message}. Try again in a minute.</p>
    </div>
  );
}

/** Run a data call and capture its error instead of throwing (so one failing source doesn't break a page). */
export async function attempt<T>(p: Promise<T>): Promise<{ data: T; error: null } | { data: null; error: DataErr }> {
  try {
    return { data: await p, error: null };
  } catch (error) {
    return { data: null, error: toDataErr(error) };
  }
}
