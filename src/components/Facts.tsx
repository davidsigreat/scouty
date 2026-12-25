import { factsJson } from "@/lib/jsonld";
import { SITE_URL } from "@/lib/site";

/** Facts about the page for search engines; people don't see them. Left out in local development, which has no address. */
export function Facts({ of }: { of: (site: string) => Record<string, unknown>[] }) {
  return SITE_URL && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: factsJson(of(SITE_URL)) }} />;
}
