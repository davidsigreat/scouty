/** Season team lists, loaded one page (PAGE_SIZE teams) at a time. */

/** One stat a column can show. */
export type StatDef = {
  key: string;
  label: string;
  /** Section in the column picker ("EPA", "OPR", "Average", ...). */
  group: string;
  digits: number;
  /** Whether the source can sort the whole list by it (server side). */
  sortable: boolean;
  title?: string;
};

export type StatCatalog = {
  stats: StatDef[];
  /** Columns shown when the user hasn't chosen any. */
  defaults: string[];
  /** Sort used when none is chosen. */
  defaultSort: string;
  /**
   * Columns of the Breakdown view, under their headings. Empty if the season has no breakdown.
   * `names` are shorter column names that make sense under the heading ("Park" under "Auto").
   */
  breakdown: { label: string; keys: string[]; names?: string[] }[];
};

export type ListRow = {
  n: number; // team number
  name: string;
  place: string; // display location
  tag: string; // small label after the location (FRC district), "" if none
  sub?: { label: string; href: string }; // small line under the team name (FTC: the event of this result)
  record: string | null; // season "W-L-T"; null for FTC, which loads it after the list
  v: Record<string, number | null>; // stat key -> value
};

export type TeamPage = {
  rows: ListRow[];
  offset: number;
  /** Total teams matching the filters, when the source reports it. */
  total: number | null;
  /** Offset of the next page, or null at the end. */
  next: number | null;
  /** Set when the upstream call failed. */
  error: string | null;
};
