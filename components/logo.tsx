/** A route line that rises through three stops: the same shape as the spending timeline. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#0F766E" />
      <path d="M7 23h6v-7h7V9h5" fill="none" stroke="#F7F8F4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="7" cy="23" r="2.6" fill="#F7F8F4" />
      <circle cx="25" cy="9" r="2.6" fill="#F5B65B" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-heading text-lg font-semibold tracking-tight ${className}`}>
      <LogoMark />
      <span className="whitespace-nowrap">
        ROAM <span className="font-normal">Budget</span>
      </span>
    </span>
  );
}
