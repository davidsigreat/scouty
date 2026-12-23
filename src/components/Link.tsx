"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Next.js' Link, but it preloads a page when someone points at, touches or tabs to the link instead
 * of as soon as the link is on screen. Our pages hold dozens of links, and each preload counts
 * toward Vercel's monthly request limit.
 */
export default function Link(props: Omit<ComponentProps<typeof NextLink>, "prefetch" | "onPointerEnter" | "onFocus">) {
  const [likely, setLikely] = useState(false);
  const preload = likely ? undefined : () => setLikely(true);
  return <NextLink {...props} prefetch={likely ? null : false} onPointerEnter={preload} onFocus={preload} />;
}
