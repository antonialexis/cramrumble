import logo240 from "@/assets/brand/logo-240.webp"
import logo480 from "@/assets/brand/logo-480.webp"
import logo960 from "@/assets/brand/logo-960.webp"
import { cn } from "@/lib/utils"

const SRC_SET = `${logo240} 240w, ${logo480} 480w, ${logo960} 960w`

/**
 * The CramRumble wordmark. Size it by height (h-*) and the width follows the
 * artwork's 1.63:1 ratio. `sizes` is the rendered width, so the browser picks
 * the smallest file that stays sharp on the screen's pixel density.
 */
export function Logo({ className, sizes = "80px", alt = "CramRumble", priority = false }) {
  return (
    <img
      src={logo480}
      srcSet={SRC_SET}
      sizes={sizes}
      width={1686}
      height={1033}
      alt={alt}
      draggable={false}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={cn("block h-12 w-auto max-w-none shrink-0 select-none", className)}
    />
  )
}
