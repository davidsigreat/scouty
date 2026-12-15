import { CA_PROVINCES, FRC_COUNTRIES, FTC_CA_REGIONS, FTC_COUNTRIES, FTC_US_REGIONS, US_STATES } from "../teams/filters.ts";

/** A US state, Canadian province or country with its own page: /region/hawaii */
export type Region = {
  slug: string;
  name: string;
  group: "United States" | "Canada" | "Other countries";
  /** Country names as the sources write them. */
  countries: string[];
  /** State or province code; "" for a whole country. */
  state: string;
  /** Team list filters, or null where the source has none for the region. */
  frc: { country: string; state: string } | null;
  ftc: { country: string; state: string } | null;
};

/** The same place under different names: the first is the one shown. */
const ALIASES = [
  ["Türkiye", "Turkey"],
  ["Taiwan", "Chinese Taipei"],
  ["United Kingdom", "Great Britain"],
];
const aliases = (name: string) => ALIASES.find((a) => a.includes(name)) ?? [name];

/** FTC regions that cover more than one state. Their team lists are filtered by the team's own state. */
const SHARED: Record<string, string> = { KS: "USMOKS", MO: "USMOKS", DC: "USCHS", ME: "USNH" };
/** FTC regions that aren't a place. */
const NOT_PLACES = new Set(["US", "CA", "ONADOD", "IND", "ECB"]);

const slugOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

const states: Region[] = US_STATES.map(({ value, label }) => {
  const code = SHARED[value] ?? `US${value}`;
  return {
    slug: slugOf(label),
    name: label,
    group: "United States",
    countries: ["USA", "United States"],
    state: value,
    frc: { country: "USA", state: value },
    ftc: FTC_US_REGIONS.some((r) => r.value === code) ? { country: "US", state: code } : null,
  };
});

const provinces: Region[] = [...new Map([...FTC_CA_REGIONS.map((r) => ({ value: r.value.slice(2), label: r.label })), ...CA_PROVINCES].map((p) => [p.value, p])).values()].map(
  ({ value, label }) => ({
    slug: slugOf(label),
    name: label,
    group: "Canada",
    countries: ["Canada"],
    state: value,
    frc: CA_PROVINCES.some((p) => p.value === value) ? { country: "Canada", state: value } : null,
    ftc: FTC_CA_REGIONS.some((r) => r.value === `CA${value}`) ? { country: "CA", state: `CA${value}` } : null,
  }),
);

const countryNames = new Set([
  ...FRC_COUNTRIES.filter((c) => c.value !== "USA" && c.value !== "Canada").map((c) => aliases(c.value)[0]),
  ...FTC_COUNTRIES.filter((c) => !NOT_PLACES.has(c.value)).map((c) => aliases(c.label)[0]),
]);
const countries: Region[] = [...countryNames].map((name) => {
  const names = aliases(name);
  const frc = FRC_COUNTRIES.find((c) => names.includes(c.value));
  const ftc = FTC_COUNTRIES.find((c) => names.includes(c.label));
  return {
    // "Georgia" the state and the country would clash, but only the state has a page.
    slug: slugOf(name),
    name,
    group: "Other countries",
    countries: names,
    state: "",
    frc: frc ? { country: frc.value, state: "" } : null,
    ftc: ftc ? { country: ftc.value, state: "" } : null,
  };
});

export const REGIONS: Region[] = [...states, ...provinces, ...countries].sort((a, b) => a.name.localeCompare(b.name));

export const regionBySlug = (slug: string): Region | null => REGIONS.find((r) => r.slug === slug.toLowerCase()) ?? null;

/** Whether an event or team with this state and country is in the region. */
export function inRegion(r: Region, state: string | null, country: string | null): boolean {
  return r.countries.includes(country ?? "") && (!r.state || r.state === (state ?? "").trim());
}
