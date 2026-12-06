import { Link } from "@/components/link"
import { BRAND_NAME, BRAND_SLUG } from "@/lib/brand"
import { cn } from "@/lib/utils"

/**
 * The Daylab symbol: a 2×2 fragment of the day grid — three days marked, today
 * still open (or, in the Lab, the one night that's different). One color
 * (currentColor, moss by default); the same geometry as scripts/brand-assets.mjs.
 */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={cn("shrink-0 text-primary", className)}>
      <rect x="8" y="8" width="21" height="21" rx="5" fill="currentColor" />
      <rect x="35" y="8" width="21" height="21" rx="5" fill="currentColor" />
      <rect x="8" y="35" width="21" height="21" rx="5" fill="currentColor" />
      <rect x="37.25" y="37.25" width="16.5" height="16.5" rx="2.75" fill="none" stroke="currentColor" strokeWidth="4.5" />
    </svg>
  )
}

/** Symbol + wordmark ("daylab", lowercase, Unbounded). */
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-md" aria-label={BRAND_NAME}>
      <LogoMark size={26} />
      <span className="font-brand text-[17px] font-semibold tracking-tight">{BRAND_SLUG}</span>
    </Link>
  )
}
