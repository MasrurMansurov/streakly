import { cn } from "@/lib/utils"

/**
 * The streak mark: one day cell (the Daylab symbol's module) instead of a flame.
 * Filled while a streak runs, outlined when there's none — sized like a lucide
 * icon (`size-3.5` etc. via className) and colored by currentColor.
 */
export function StreakGlyph({ className, empty = false, ...props }: { className?: string; empty?: boolean } & React.ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-3.5 shrink-0", className)} {...props}>
      {empty ? (
        <rect x="2.75" y="2.75" width="10.5" height="10.5" rx="2.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      ) : (
        <rect x="2" y="2" width="12" height="12" rx="3" fill="currentColor" />
      )}
    </svg>
  )
}
