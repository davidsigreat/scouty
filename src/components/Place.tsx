import { flagsOf, splitPlace, type Flag } from "@/lib/flags/place";
import type { Region } from "@/lib/regions/list";

function Picture({ flag, big }: { flag: Flag; big?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny files that are the right size already
    <img
      src={flag.src!}
      alt={flag.name}
      width={big ? 36 : 18}
      height={big ? 24 : 12}
      loading="lazy"
      decoding="async"
      className={`inline-block shrink-0 object-cover ring-1 ring-white/20 ${big ? "h-6 w-9 rounded" : "mr-1 h-3 w-[18px] rounded-[2px] align-[-1px]"}`}
    />
  );
}

function Flags({ flags }: { flags: Flag[] }) {
  return flags.map((f) => (
    <span key={f.code} title={f.name} className="ml-1.5 whitespace-nowrap first:ml-0.5">
      <Picture flag={f} />
      <span aria-hidden>{f.code}</span>
    </span>
  ));
}

/** "Honolulu, HI, USA" as its city and flags. Without a country it knows, the text as it is. */
export function Place({ children }: { children: string }) {
  const { text, flags } = splitPlace(children);
  if (!flags.length) return children;
  return (
    <>
      {text && `${text} `}
      <Flags flags={flags} />
    </>
  );
}

/** The same for "2026 · HIHO · Honolulu, HI, USA". */
export function SubPlace({ children }: { children: string }) {
  const at = children.lastIndexOf(" · ") + 1;
  return (
    <>
      {at > 0 && `${children.slice(0, at)}· `}
      <Place>{at ? children.slice(at + 2) : children}</Place>
    </>
  );
}

/** Big flags with their codes underneath, for the top of a page. */
export function BigFlags({ flags }: { flags: Flag[] }) {
  if (!flags.length) return null;
  return (
    <div className="flex shrink-0 gap-2">
      {flags.map((f) => (
        <span key={f.code} title={f.name} className="flex flex-col items-center gap-1 text-xs font-semibold leading-none text-neutral-200">
          <Picture flag={f} big />
          <span aria-hidden>{f.code}</span>
        </span>
      ))}
    </div>
  );
}

/** A region's own flag, before its name. Provinces have the country's. */
export function RegionFlag({ region }: { region: Region }) {
  const flag = flagsOf(region.countries[0], region.state)?.at(-1);
  return flag?.src ? (
    <span aria-hidden className="mr-1">
      <Picture flag={flag} />
    </span>
  ) : null;
}
