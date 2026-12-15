/**
 * Filter choices for the season team lists (shared by server and browser, so no server-only).
 * FRC values are what Statbotics filters on; FTC regions are FTCScout's RegionOption codes, with
 * FTCScout's own display names (packages/web/src/lib/util/regions.ts in ftc-scout/ftc-scout).
 */

export type Opt = { value: string; label: string };

/* ---------- FRC (Statbotics) ---------- */

export const FRC_COUNTRIES: Opt[] = [
  "USA", "Canada", "Türkiye", "Mexico", "Israel", "Chinese Taipei", "China", "Australia", "Brazil", "India",
].map((c) => ({ value: c, label: c }));

export const US_STATES: Opt[] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"],
  ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"],
  ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"],
  ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"],
  ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
].map(([value, label]) => ({ value, label }));

export const CA_PROVINCES: Opt[] = [
  ["AB", "Alberta"], ["BC", "British Columbia"], ["ON", "Ontario"], ["QC", "Québec"],
].map(([value, label]) => ({ value, label }));

export const FRC_STATES: Record<string, Opt[]> = { USA: US_STATES, Canada: CA_PROVINCES };

export const FRC_DISTRICTS: Opt[] = [
  ["ca", "California"], ["fch", "FIRST Chesapeake"], ["fim", "Michigan"], ["fin", "Indiana"], ["fit", "Texas"],
  ["fma", "Mid-Atlantic"], ["fnc", "North Carolina"], ["fsc", "South Carolina"], ["isr", "Israel"],
  ["ne", "New England"], ["ont", "Ontario"], ["pch", "Peachtree"], ["pnw", "Pacific Northwest"],
  ["win", "Wisconsin"],
].map(([value, label]) => ({ value, label }));

/* ---------- FTC (FTCScout regions) ---------- */

export const FTC_US_REGIONS: Opt[] = [
  ["USAK", "Alaska"], ["USAL", "Alabama"], ["USAR", "Arkansas"], ["USAZ", "Arizona"],
  ["USCA", "California (all)"], ["USCALA", "California - Los Angeles"], ["USCALS", "California - LAUSD"],
  ["USCANO", "California - Northern"], ["USCASD", "California - San Diego"], ["USCHS", "Chesapeake"],
  ["USCO", "Colorado"], ["USCT", "Connecticut"], ["USDE", "Delaware"], ["USFCT", "Four Corners"],
  ["USFL", "Florida"], ["USGA", "Georgia"], ["USHI", "Hawaii"], ["USIA", "Iowa"], ["USID", "Idaho"],
  ["USIL", "Illinois"], ["USIN", "Indiana"], ["USKY", "Kentucky"], ["USLA", "Louisiana"],
  ["USMA", "Massachusetts"], ["USMD", "Maryland"], ["USMI", "Michigan"], ["USMN", "Minnesota"],
  ["USMOKS", "Missouri & Kansas"], ["USMS", "Mississippi"], ["USMT", "Montana"], ["USNC", "North Carolina"],
  ["USND", "North Dakota"], ["USNE", "Nebraska"], ["USNH", "New Hampshire"], ["USNJ", "New Jersey"],
  ["USNM", "New Mexico"], ["USNV", "Nevada"], ["USNY", "New York (all)"], ["USNYEX", "New York - Excelsior"],
  ["USNYLI", "New York - Long Island"], ["USNYNY", "New York - NYC"], ["USOH", "Ohio"], ["USOK", "Oklahoma"],
  ["USOR", "Oregon"], ["USPA", "Pennsylvania"], ["USPR", "Puerto Rico"], ["USRI", "Rhode Island"],
  ["USSC", "South Carolina"], ["USTN", "Tennessee"], ["USTX", "Texas (all)"], ["USTXCE", "Texas - Central"],
  ["USTXHO", "Texas - Houston"], ["USTXNO", "Texas - North"], ["USTXSO", "Texas - South"],
  ["USTXWP", "Texas - West & Panhandle"], ["USUT", "Utah"], ["USVA", "Virginia"], ["USVT", "Vermont"],
  ["USWA", "Washington"], ["USWI", "Wisconsin"], ["USWV", "West Virginia"], ["USWY", "Wyoming"],
  ["USARL", "Adventist Robotics League"],
].map(([value, label]) => ({ value, label }));

export const FTC_CA_REGIONS: Opt[] = [
  ["CAAB", "Alberta"], ["CABC", "British Columbia"], ["CANL", "Newfoundland and Labrador"], ["CAON", "Ontario"],
  ["CAQC", "Québec"],
].map(([value, label]) => ({ value, label }));

/** International regions are one per country (plus a few FIRST programs), so they're the "country" choice. */
export const FTC_COUNTRIES: Opt[] = [
  ["US", "USA"], ["CA", "Canada"],
  ...[
    ["AR", "Argentina"], ["AU", "Australia"], ["BR", "Brazil"], ["CN", "China"], ["CO", "Colombia"],
    ["CY", "Cyprus"], ["ECB", "Eastern Caribbean"], ["EC", "Ecuador"], ["EG", "Egypt"], ["SV", "El Salvador"],
    ["FR", "France"], ["DE", "Germany"], ["GB", "Great Britain"], ["GR", "Greece"], ["HT", "Haiti"],
    ["HKG", "Hong Kong"], ["HU", "Hungary"], ["IN", "India"], ["ID", "Indonesia"], ["IL", "Israel"],
    ["IT", "Italy"], ["JM", "Jamaica"], ["JP", "Japan"], ["KZ", "Kazakhstan"], ["KW", "Kuwait"],
    ["LY", "Libya"], ["LT", "Lithuania"], ["MY", "Malaysia"], ["MX", "Mexico"], ["MD", "Moldova"],
    ["MA", "Morocco"], ["NL", "Netherlands"], ["NZ", "New Zealand"], ["NG", "Nigeria"], ["PA", "Panama"],
    ["PY", "Paraguay"], ["PL", "Poland"], ["PT", "Portugal"], ["QA", "Qatar"], ["RO", "Romania"],
    ["RU", "Russia"], ["SA", "Saudi Arabia"], ["ZA", "South Africa"], ["KR", "South Korea"], ["ES", "Spain"],
    ["TW", "Taiwan"], ["TH", "Thailand"], ["TT", "Trinidad and Tobago"], ["TR", "Turkey"], ["UA", "Ukraine"],
    ["AE", "United Arab Emirates"], ["VE", "Venezuela"], ["VN", "Vietnam"],
    ["ONADOD", "Military & Diplomatic"], ["IND", "Independent"],
  ].sort((a, b) => a[1].localeCompare(b[1])),
].map(([value, label]) => ({ value, label }));

export const FTC_SUBREGIONS: Record<string, Opt[]> = { US: FTC_US_REGIONS, CA: FTC_CA_REGIONS };

/**
 * The FTCScout region for a country + state choice: "All" with no country, the whole US with no
 * state, or null when a choice is still needed (Canada has no country-wide region).
 */
export function ftcRegion(country: string, state: string): string | null {
  if (!country) return "All";
  const subs = FTC_SUBREGIONS[country];
  if (!subs) return FTC_COUNTRIES.some((c) => c.value === country) ? country : null;
  if (subs.some((s) => s.value === state)) return state;
  return country === "US" ? "UnitedStates" : null;
}

/* ---------- list query (shared by page, API route and client) ---------- */

/**
 * `sort` is a stat key ("" = the program's default). `cols` is the ordered list of stat keys to
 * show (empty = defaults); it only affects display, never which rows are fetched.
 */
export type ListQuery = {
  /** Which program's list; "" for both side by side. */
  program: "" | "frc" | "ftc";
  /** Season to list; 0 = the latest one with results. */
  season: number;
  country: string;
  state: string;
  district: string;
  sort: string;
  asc: boolean;
  cols: string[];
  /** Like `cols`, this only affects display. */
  view: "" | "breakdown";
};

/** In the Breakdown view, only sort by a stat it shows; the order would look random otherwise. */
export function sortInView(sort: string, view: ListQuery["view"], catalog: { defaultSort: string; breakdown: { keys: string[] }[] }): string {
  const hidden = view === "breakdown" && catalog.breakdown.length > 0 && !catalog.breakdown.some((s) => s.keys.includes(sort));
  return hidden ? catalog.defaultSort : sort;
}

const STAT_KEY = /^[\w:]{1,60}$/;

export function parseListQuery(get: (k: string) => string | null | undefined): ListQuery {
  const sort = get("sort") ?? "";
  const program = get("program");
  const season = Number(get("season"));
  return {
    program: program === "frc" || program === "ftc" ? program : "",
    season: Number.isInteger(season) && season > 1990 && season < 2100 ? season : 0,
    country: get("country") ?? "",
    state: get("state") ?? "",
    district: get("district") ?? "",
    sort: STAT_KEY.test(sort) ? sort : "",
    asc: get("dir") === "asc",
    cols: (get("cols") ?? "")
      .split(",")
      .filter((c) => STAT_KEY.test(c))
      .slice(0, 30),
    view: get("view") === "breakdown" ? "breakdown" : "",
  };
}

/** Query string for the list. `withCols: false` leaves out the display-only choices (columns, view). */
export function listQueryString(q: ListQuery, extra: Record<string, string | number> = {}, withCols = true): string {
  const p = new URLSearchParams();
  if (q.program) p.set("program", q.program);
  if (q.season) p.set("season", String(q.season));
  if (q.country) p.set("country", q.country);
  if (q.state) p.set("state", q.state);
  if (q.district) p.set("district", q.district);
  if (q.sort) p.set("sort", q.sort);
  if (q.asc) p.set("dir", "asc");
  if (withCols && q.cols.length) p.set("cols", q.cols.join(","));
  if (withCols && q.view) p.set("view", q.view);
  for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
  return p.toString();
}

export const PAGE_SIZE = 50;
