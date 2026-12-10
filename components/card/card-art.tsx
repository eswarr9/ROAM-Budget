import { LogoMark } from "@/components/logo";

/** A picture of the ROAM Card. Decorative: the page around it says what it is. */
export function CardArt({ tierName = "ROAM Lite", className = "" }: { tierName?: string; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`relative flex aspect-[1.586] w-full max-w-sm flex-col justify-between overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#0f766e_0%,#134e4a_55%,#0b2f2c_100%)] p-5 text-[#f7f8f4] shadow-lg select-none sm:p-6 ${className}`}
    >
      <svg viewBox="0 0 400 252" className="pointer-events-none absolute inset-0 size-full opacity-25" preserveAspectRatio="none">
        <path d="M-10 230 H120 V160 H230 V80 H420" fill="none" stroke="#f5b65b" strokeWidth="3" />
        <circle cx="230" cy="80" r="6" fill="#f5b65b" />
      </svg>
      <div className="relative flex items-start justify-between gap-4">
        <span className="flex items-center gap-2 font-heading text-lg font-semibold tracking-tight">
          <LogoMark className="size-7" /> ROAM
        </span>
        <span className="text-sm font-medium text-[#f5b65b]">{tierName}</span>
      </div>
      <div className="relative">
        <div className="mb-4 h-7 w-10 rounded-md bg-[linear-gradient(135deg,#f5d08b,#c9962f)]" />
        <p className="font-mono text-base tracking-[0.2em] sm:text-lg">•••• •••• •••• 2026</p>
        <p className="mt-1 text-xs tracking-wide text-[#a9cdc7] uppercase">Preview card</p>
      </div>
    </div>
  );
}
