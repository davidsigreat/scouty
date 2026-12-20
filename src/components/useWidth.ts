"use client";

import { useEffect, useRef, useState } from "react";

/** The element's width in pixels, so charts can draw at real size and keep their text readable. */
export function useWidth(initial = 720) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      // Zero while hidden; keep the last width for when it shows again.
      if (e.contentRect.width) setWidth(Math.max(260, Math.round(e.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}
