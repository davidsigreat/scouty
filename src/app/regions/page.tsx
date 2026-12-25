import Link from "@/components/Link";
import type { Metadata } from "next";
import { RegionFlag } from "@/components/Place";
import { Card } from "@/components/ui";
import { REGIONS } from "@/lib/regions/list";

export const metadata: Metadata = { title: "FRC and FTC by state and country", description: "Top FIRST Robotics teams, upcoming events and recent winners by US state, Canadian province and country." };

export default function Page() {
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">Regions</h1>
        <p className="text-sm text-neutral-400">Each page has a region&apos;s top FRC and FTC teams, upcoming events and recent winners.</p>
      </header>
      {(["United States", "Canada", "Other countries"] as const).map((g) => (
        <Card key={g} title={g}>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {REGIONS.filter((r) => r.group === g).map((r) => (
              <li key={r.slug}>
                <Link href={`/region/${r.slug}`} className="text-sky-300 hover:underline">
                  <RegionFlag region={r} />
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
