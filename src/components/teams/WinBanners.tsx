import localFont from "next/font/local";
import Image from "next/image";
import Link from "@/components/Link";
import firstLogo from "./banner/first.png";
import frcLogo from "./banner/frc.png";
import ftcLogo from "./banner/ftc.png";
import { bannerTitles } from "@/lib/event/awards";
import type { NEvent } from "@/lib/event/types";

/**
 * Archivo's heavy cut is close to the lettering on the real banners. Google's file has every weight
 * and width (90 KB), so these hold only the one used here. The second has the letters of Turkish,
 * Polish and the like, and is only downloaded for a name that needs it.
 */
const archivo = localFont({ src: "./banner/archivo-latin.woff2", weight: "800", preload: false, adjustFontFallback: false });
const archivoExt = localFont({ src: "./banner/archivo-ext.woff2", weight: "800", preload: false, declarations: [{ prop: "unicode-range", value: "U+100-17F, U+218-21B" }] });
const FONT = `${archivo.style.fontFamily}, ${archivoExt.style.fontFamily}, sans-serif`;

/**
 * A banner for each event the team won this season, laid out like the ones FIRST hands out.
 * Nothing if there are none.
 */
export async function WinBanners({ team, events }: { team: number; events: Promise<NEvent | null>[] }) {
  // An event that doesn't load only loses its own banner.
  const loaded = await Promise.all(events.map((e) => e.catch(() => null)));
  const banners = loaded.flatMap((ev) => (ev ? bannerTitles(ev, team).map((title) => ({ ev, title })) : []));
  if (!banners.length) return null;
  return (
    // The outer box keeps the page's own spacing, which zoom would shrink too.
    <div>
      <ul aria-label="Banners" style={{ fontFamily: FONT }} className="grid grid-cols-[repeat(auto-fill,10rem)] gap-4 uppercase [zoom:0.667]">
        {banners.map(({ ev, title }) => (
          <li key={`${ev.basePath}:${title}`} className="flex">
            <Link
              href={ev.basePath}
              title={`${title}, ${ev.name}, ${ev.seasonLabel}`}
              className={`flex min-h-[268px] w-full flex-col items-center px-1.5 text-center font-extrabold leading-none text-white hover:brightness-110 focus-visible:brightness-110 ${ev.program === "frc" ? "bg-[#005ca5] pb-5 pt-8" : "bg-[#ff6e12] pb-[26px] pt-[23px]"}`}
            >
              {ev.program === "frc" ? (
                <>
                  <Image src={frcLogo} alt="FIRST Robotics Competition" unoptimized className="w-[103px]" />
                  <span className="mt-[23px] flex h-[15px] items-center">
                    {title === "Impact Award" && <Image src={firstLogo} alt="FIRST" unoptimized className="w-[51px]" />}
                  </span>
                  <span className="mt-2 whitespace-nowrap text-[16px]">{title}</span>
                  <span className="mt-2 text-[11.5px] tracking-wider">{ev.seasonLabel}</span>
                  <EventName name={ev.name} className="mt-2" />
                </>
              ) : (
                <>
                  <Image src={ftcLogo} alt="FIRST Tech Challenge" unoptimized className="w-[84px]" />
                  <EventName name={ev.name} className="my-auto py-3 text-[#084d90]" />
                  <span className="text-[18.5px]">{title}</span>
                  <span className="mt-[25px] text-[14px]">{ev.seasonLabel.replace(/^(\d\d)(\d\d)–(\d\d)$/, "$1$2 - $1$3")}</span>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lettered as large as its longest word allows, and smaller when the name is long. */
function EventName({ name, className }: { name: string; className: string }) {
  const longest = Math.max(...name.split(/[\s-]+/).map((w) => w.length));
  const size = Math.min(name.length > 45 ? 11 : 14, 178 / longest);
  return (
    <span className={`max-w-full text-balance leading-[1.1] [overflow-wrap:anywhere] ${className}`} style={{ fontSize: size }}>
      {name}
    </span>
  );
}
