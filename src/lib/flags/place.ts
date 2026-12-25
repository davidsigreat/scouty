import { CA_PROVINCES, FTC_CA_REGIONS, US_STATES } from "../teams/filters.ts";
import { COUNTRY_CODES } from "./countries.ts";

/** A flag and the code next to it. `src` is null when there's no picture for it. */
export type Flag = { src: string | null; code: string; name: string };

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .trim()
    .toLowerCase();

const COUNTRIES = new Map([...COUNTRY_CODES].map(([name, code]) => [plain(name), { code, name }]));
/** What the sources write, where it isn't the name above. */
const SPELLINGS: Record<string, string> = {
  usa: "us",
  "united states of america": "us",
  turkey: "tr",
  turkiye: "tr",
  "chinese taipei": "tw",
  "great britain": "gb",
  "czech republic": "cz",
  czechia: "cz",
  macedonia: "mk",
  swaziland: "sz",
  eswatini: "sz",
  "ivory coast": "ci",
  "bosnia-herzegovina": "ba",
  "democratic republic of the congo": "cd",
  "hong kong": "hk",
  macau: "mo",
};
const NAMES = new Map([...COUNTRY_CODES].map(([name, code]) => [code, name]));
for (const [name, code] of Object.entries(SPELLINGS)) if (!COUNTRIES.has(name)) COUNTRIES.set(name, { code, name: NAMES.get(code) ?? name });

const byCodeAndName = (list: { value: string; label: string }[]) => new Map(list.flatMap((s) => [[plain(s.value), s] as const, [plain(s.label), s] as const]));
const STATES = byCodeAndName([
  ...US_STATES,
  { value: "DC", label: "District of Columbia" },
  { value: "OH", label: "OHI" },
  { value: "PR", label: "Puerto Rico" },
  { value: "GU", label: "Guam" },
  { value: "AS", label: "American Samoa" },
  { value: "AA", label: "Armed Forces Americas" },
  { value: "AE", label: "Armed Forces Europe" },
  { value: "AE", label: "Armed Forces - Europe" },
  { value: "AP", label: "Armed Forces Pacific" },
]);
const PROVINCES = byCodeAndName([
  ...FTC_CA_REGIONS.map((r) => ({ value: r.value.slice(2), label: r.label })),
  ...CA_PROVINCES,
  { value: "MB", label: "Manitoba" },
  { value: "NB", label: "New Brunswick" },
  { value: "SK", label: "Saskatchewan" },
  { value: "NS", label: "Nova Scotia" },
  { value: "PE", label: "Prince Edward Island" },
  { value: "YT", label: "Yukon" },
]);

const picture = (file: string) => `/flags/${file}.png`;
const country = (code: string): Flag => ({ src: picture(code), code: code.toUpperCase(), name: NAMES.get(code) ?? code });

/** A US state's flag. DC and the military's addresses have no picture, and the territories' are with the countries'. */
function state(value: string, label: string): Flag {
  const name = STATES.get(plain(value))?.label;
  const code = value.toLowerCase();
  const file = ["DC", "AA", "AE", "AP"].includes(value) ? null : ["PR", "GU", "AS"].includes(value) ? code : `us-${code}`;
  return { src: file && picture(file), code: value, name: name === "OHI" ? "Ohio" : (name ?? label) };
}

/** The flags for a country and state as the sources write them, or null for a country that isn't known. */
export function flagsOf(countryName: string, stateName = ""): Flag[] | null {
  const c = COUNTRIES.get(plain(countryName));
  if (!c) return null;
  const s = c.code === "us" ? STATES.get(plain(stateName)) : c.code === "ca" ? PROVINCES.get(plain(stateName)) : undefined;
  if (!s) return [country(c.code)];
  // Provinces have no pictures, so theirs is the country's flag with their own code.
  if (c.code === "ca") return [{ src: picture("ca"), code: s.value, name: `${s.label}, Canada` }];
  const own = state(s.value, s.label);
  return own.src ? [country("us"), own] : [{ src: picture("us"), code: own.code, name: `${own.name}, United States` }];
}

/** Splits "Honolulu, HI, USA" into the text to keep ("Honolulu") and the flags for the rest. */
export function splitPlace(place: string): { text: string; flags: Flag[] } {
  const parts = place.split(",").map((p) => p.trim());
  const countryName = parts.at(-1) ?? "";
  const stateName = parts.at(-2) ?? "";
  const alone = flagsOf(countryName);
  if (!alone) return { text: place, flags: [] };
  const flags = flagsOf(countryName, stateName)!;
  const stated = flags.length > 1 || flags[0].code !== alone[0].code;
  const rest = parts.slice(0, stated ? -2 : -1);
  // Other countries' region codes ("34", "TA") say nothing next to a city. "XX" is a blank.
  if (!stated && rest.length && (/^XX$|^OTH$/.test(stateName) || (rest.length > 1 && /^[A-Z0-9]{1,3}$/.test(stateName)))) rest.pop();
  return { text: rest.filter((p, i) => p && plain(p) !== plain(rest[i - 1] ?? "")).join(", "), flags };
}
