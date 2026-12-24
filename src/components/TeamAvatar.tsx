"use client";

import { teamNumberOf, type TeamId } from "@/lib/team-id";
import { useCallback, useState } from "react";
import type { Program } from "@/lib/event/types";
import { SMOOTH_LOGO_CLASS, submittedLogo } from "@/lib/submitted-logos";

/**
 * A team's logo, loaded lazily from /api/avatar (only when it scrolls into view). Shows a
 * small "n/a" box when the team has none. FRC avatars sit on FIRST blue, like on TBA.
 */
export function TeamAvatar({ program, number, year, size = 20, alt = "", className = "" }: { program: Program; number: TeamId; /** FRC: that season's logo. */ year?: number; size?: number; /** Only where the team's name isn't right next to it, or on its own page. */ alt?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  // A server-rendered image can fail before React attaches onError; catch that on mount.
  const check = useCallback((el: HTMLImageElement | null) => {
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  const sent = submittedLogo(program, teamNumberOf(number));
  // Keep the space so numbers stay aligned in tables.
  if (failed) {
    return (
      <span
        title="No team logo"
        className={`inline-flex shrink-0 items-center justify-center rounded-sm bg-white/10 align-middle font-medium leading-none text-neutral-400 ${className}`}
        style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.4)) }}
      >
        n/a
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny pixel-art logos; next/image would add nothing
    <img
      ref={check}
      src={sent ?? `/api/avatar/${program}/${teamNumberOf(number)}${year ? `?year=${year}` : ""}`}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 rounded-sm align-middle ${sent ? SMOOTH_LOGO_CLASS : "[image-rendering:pixelated]"} ${program === "frc" && !sent ? "bg-[#0066b3]" : "bg-white/10"} ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
