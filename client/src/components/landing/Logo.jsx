import mark192 from "@/assets/brand/mark-192.webp"
import mark96 from "@/assets/brand/mark-96.webp"
import wordmark300 from "@/assets/brand/wordmark-300.webp"
import wordmark600 from "@/assets/brand/wordmark-600.webp"
import wordmark1200 from "@/assets/brand/wordmark-1200.webp"
import wordmarkDark300 from "@/assets/brand/wordmark-dark-300.webp"
import wordmarkDark600 from "@/assets/brand/wordmark-dark-600.webp"
import wordmarkDark1200 from "@/assets/brand/wordmark-dark-1200.webp"
import { cn } from "@/lib/utils"

const INK = { src: wordmark600, srcSet: `${wordmark300} 300w, ${wordmark600} 600w, ${wordmark1200} 1200w` }
const CREAM = { src: wordmarkDark600, srcSet: `${wordmarkDark300} 300w, ${wordmarkDark600} 600w, ${wordmarkDark1200} 1200w` }

/**
 * The "cramrumble" wordmark (7:1). Size the wrapper by height (h-*), or pass
 * fit="width" and size it by width. `tone="auto"` follows the theme: "cram"
 * is ink on light pages and cream on dark ones. Use "light" or "dark" when the
 * logo sits on a surface that keeps its colour in both themes.
 * `sizes` is the rendered width, so the browser loads the smallest sharp file.
 */
export function Logo({ className, tone = "auto", fit = "height", sizes = "200px", alt = "CramRumble", priority = false }) {
  const img = (set, extra) => (
    <img
      {...set}
      sizes={sizes}
      width={1214}
      height={173}
      alt={alt}
      draggable={false}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      className={cn("max-w-none select-none", fit === "width" ? "h-auto w-full" : "h-full w-auto", extra)}
    />
  )
  return (
    <span className={cn("inline-flex h-7 shrink-0", fit === "width" && "h-auto", className)}>
      {tone === "auto" ? (
        <>
          {img(INK, "dark:hidden")}
          {img(CREAM, "hidden dark:block")}
        </>
      ) : (
        img(tone === "dark" ? CREAM : INK)
      )}
    </span>
  )
}

/** The bolt "u" on its own: for spaces too narrow for the wordmark. */
export function LogoMark({ className, alt = "CramRumble" }) {
  return (
    <img
      src={mark96}
      srcSet={`${mark96} 96w, ${mark192} 192w`}
      sizes="48px"
      width={192}
      height={192}
      alt={alt}
      draggable={false}
      decoding="async"
      className={cn("block size-9 shrink-0 select-none", className)}
    />
  )
}
