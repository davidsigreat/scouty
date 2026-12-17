/** AllianceScope's mark: a magnifying glass over stat bars. The favicon version is in scripts/make-icons.mjs. */
export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="5 5 53 53" fill="none" strokeLinecap="round" aria-hidden="true" className={className}>
      <path d="M42.5 42.5 53 53" stroke="#38bdf8" strokeWidth="8" />
      <circle cx="28" cy="28" r="19" stroke="#fff" strokeWidth="5.5" />
      <path d="M20 35v-6M28 35V24M36 35V19" stroke="#38bdf8" strokeWidth="5" />
    </svg>
  );
}
