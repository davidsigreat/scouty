import type { ListRow, TeamPage } from "./types";

/** A TeamPage on its way to the browser: stat names are listed once, and each row has only its values, in that order. */
export type PackedPage = Omit<TeamPage, "rows"> & { keys: string[]; rows: (Omit<ListRow, "v"> & { v: (number | null)[] })[] };

export function packPage(page: TeamPage): PackedPage {
  const keys = [...new Set(page.rows.flatMap((r) => Object.keys(r.v)))];
  return { ...page, keys, rows: page.rows.map((r) => ({ ...r, v: keys.map((k) => r.v[k] ?? null) })) };
}

export function unpackRows({ keys, rows }: PackedPage): ListRow[] {
  return rows.map((r) => ({ ...r, v: Object.fromEntries(keys.map((k, i) => [k, r.v[i]])) }));
}
