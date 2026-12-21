import { cn } from "@/lib/cn";

export const BRAND_NAME = "Guryo";

/**
 * The Guryo mark: one continuous line draws a house (Guryo means "houses") whose
 * right wall turns inward to form the letter G. One solid colour, so it holds up
 * at favicon size.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("h-8 w-8 shrink-0 text-rose-600", className)}>
      <path
        d="M26 12.6 16 5 6 12.6V27h20v-8.4h-8.6"
        fill="none"
        stroke="currentColor"
        strokeWidth={3.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Mark + lowercase "guryo" wordmark. `tone` picks the text colour for light or dark backgrounds. */
export function Logo({
  tone = "dark",
  showName = true,
  className,
  markClassName,
  nameClassName,
}: {
  tone?: "dark" | "light";
  showName?: boolean;
  className?: string;
  markClassName?: string;
  nameClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={markClassName} />
      {showName && (
        <span
          className={cn(
            "text-[1.35rem] font-semibold leading-none tracking-[-0.035em]",
            tone === "dark" ? "text-[#16202B]" : "text-white",
            nameClassName,
          )}
        >
          guryo
        </span>
      )}
    </span>
  );
}
