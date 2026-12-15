import type { ReactNode } from "react";

type Option = { value: string; label: string; count?: number };

/** A labelled filter dropdown. "" is the choice that turns the filter off (`all`). */
export function Pick({ label, all, value, options, onChange }: { label: string; all: string; value: string; options: readonly Option[]; onChange: (v: string) => void }) {
  return (
    <Select label={label} value={value} onChange={onChange} on={!!value}>
      <option value="">{all}</option>
      {value && !options.some((o) => o.value === value) && <option value={value}>{value} (0)</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
          {o.count !== undefined && ` (${o.count})`}
        </option>
      ))}
    </Select>
  );
}

/** Country, then state or province once the country is one that has them. `country` and `state` are region slugs. */
export function RegionPick({
  country,
  state,
  countries,
  states,
  onChange,
}: {
  country: string;
  state: string;
  countries: readonly Option[];
  /** The chosen country's states; none hides the dropdown. */
  states: readonly Option[];
  /** Gets the state's slug, the country's, or "". */
  onChange: (region: string) => void;
}) {
  const province = country === "canada";
  return (
    <>
      <Pick label="Country" all="All countries" value={country} options={countries} onChange={onChange} />
      {(states.length > 0 || state) && (
        <Pick label={province ? "Province" : "State"} all={province ? "All provinces" : "All states"} value={state} options={states} onChange={(s) => onChange(s || country)} />
      )}
    </>
  );
}

export function Select({ label, value, onChange, on = false, children }: { label: string; value: string; onChange: (v: string) => void; on?: boolean; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-neutral-400">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full rounded-md border bg-neutral-900 px-2 py-1.5 text-sm focus:border-sky-400 focus:outline-none sm:max-w-44 ${on ? "border-sky-400/50 text-sky-200" : "border-white/10 text-neutral-100"}`}
      >
        {children}
      </select>
    </label>
  );
}
