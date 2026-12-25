export function SearchBox({ defaultValue = "", big = false }: { defaultValue?: string; big?: boolean }) {
  return (
    <form action="/search" role="search" className="w-full">
      <input
        name="q"
        defaultValue={defaultValue}
        placeholder={big ? "Team, event or event code…" : "Team or event…"}
        aria-label="Search teams and events"
        className={`w-full rounded-lg border border-white/10 bg-white/5 text-neutral-100 placeholder:text-neutral-500 focus:border-sky-400/60 focus:outline-none ${
          big ? "px-4 py-3 text-base" : "px-3 py-1.5 text-sm"
        }`}
      />
    </form>
  );
}
