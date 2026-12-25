import { nameWithYear } from "./event/seo.ts";
import type { NEvent } from "./event/types";

/** Facts about a page for search engines, in schema.org's words. `site` is the site's address, without a slash at the end. */
type Facts = Record<string, unknown>;

const breadcrumbs = (site: string, trail: [name: string, path: string][]): Facts => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${site}${path}` })),
});

const SPORT = { frc: "FIRST Robotics Competition", ftc: "FIRST Tech Challenge" };

export const siteFacts = (site: string): Facts[] => [
  { "@type": "WebSite", name: "AllianceScope", url: `${site}/`, description: "Rankings, results and stats for FRC and FTC teams and events." },
];

export function teamFacts(site: string, t: { program: "frc" | "ftc"; number: number; name: string; location: string; website?: string | null }): Facts[] {
  const P = t.program.toUpperCase();
  const path = `/${t.program}/team/${t.number}`;
  return [
    {
      "@type": "SportsTeam",
      name: `${P} ${t.number} ${t.name}`,
      alternateName: [t.name, `${P} ${t.number}`],
      sport: SPORT[t.program],
      url: `${site}${path}`,
      ...(t.location && { location: { "@type": "Place", name: t.location, address: t.location } }),
      ...(t.website && /^https?:\/\//.test(t.website) && { sameAs: [t.website] }),
    },
    breadcrumbs(site, [["Teams", "/teams"], [`${P} teams`, `/teams?program=${t.program}`], [`${P} ${t.number}`, path]]),
  ];
}

export function eventFacts(site: string, ev: Pick<NEvent, "program" | "basePath" | "name" | "start" | "end" | "location">): Facts[] {
  const P = ev.program.toUpperCase();
  const name = nameWithYear(ev);
  return [
    // Search engines need a place for an event, so one without it is left out.
    ...(ev.location
      ? [
          {
            "@type": "SportsEvent",
            name,
            sport: SPORT[ev.program],
            startDate: ev.start.slice(0, 10),
            endDate: ev.end.slice(0, 10),
            url: `${site}${ev.basePath}`,
            location: { "@type": "Place", name: ev.location, address: ev.location },
          },
        ]
      : []),
    breadcrumbs(site, [["Events", "/events"], [`${P} events`, `/events?program=${ev.program}`], [name, ev.basePath]]),
  ];
}

/** Ready to put in a script tag: names come from other people, so "<" can't be left to end the tag early. */
export const factsJson = (facts: Facts[]): string => JSON.stringify({ "@context": "https://schema.org", "@graph": facts }).replace(/</g, "\\u003c");
