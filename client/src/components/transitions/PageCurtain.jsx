import { useEffect, useRef, useState } from "react"
import { motion } from "motion/react"

import { LogoMark } from "@/components/landing/Logo"
import { TornEdge } from "@/components/landing/chapters/TornEdge"
import { EASE_IN_OUT } from "@/components/landing/motion-tokens"
import { prefersReducedMotion } from "@/components/landing/parallax/scrollEngine"
import { usePathname } from "@/lib/router"
import { cn } from "@/lib/utils"

const STAGGER = 0.07
// Fallbacks only: the phases advance when the sheets finish animating.
const COVER_FALLBACK_MS = 1600
const REVEAL_FALLBACK_MS = 1800

const jumpToTop = () => window.scrollTo({ top: 0, left: 0, behavior: "instant" })

/**
 * Returns the path to render plus the curtain props. When the next path is a
 * different kind of page, the curtain covers the screen, the page swaps
 * underneath, then the curtain lifts away.
 */
export function useCurtainedPath(kindOf) {
  const live = usePathname()
  const [path, setPath] = useState(live)
  const [state, setState] = useState("idle")
  const [retry, setRetry] = useState(0)
  const latest = useRef(live)
  const shown = useRef(live)
  const phase = useRef("idle")
  const fallback = useRef(0)

  useEffect(() => {
    latest.current = live
  }, [live])

  useEffect(() => () => clearTimeout(fallback.current), [])

  const show = (next) => {
    shown.current = next
    setPath(next)
    if (!window.location.hash) jumpToTop()
  }

  const enter = (next, ms, onTimeout) => {
    phase.current = next
    setState(next)
    clearTimeout(fallback.current)
    if (ms) fallback.current = setTimeout(onTimeout, ms)
  }

  const onRevealed = () => {
    if (phase.current !== "reveal") return
    enter("idle")
    // The URL moved again mid-transition: run once more.
    if (latest.current !== shown.current) setRetry((n) => n + 1)
  }

  const onCovered = () => {
    if (phase.current !== "cover") return
    show(latest.current)
    phase.current = "swapping"
    // Give the new page a frame to paint before lifting the curtain.
    requestAnimationFrame(() => requestAnimationFrame(() => enter("reveal", REVEAL_FALLBACK_MS, onRevealed)))
  }

  useEffect(() => {
    if (phase.current !== "idle" || live === shown.current) return
    if (kindOf(live) === kindOf(shown.current) || prefersReducedMotion()) {
      show(live)
      return
    }
    enter("cover", COVER_FALLBACK_MS, onCovered)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, retry])

  return { path, curtain: { state, onCovered, onRevealed } }
}

const PANELS = [
  { bg: "bg-main", edge: "text-main" },
  { bg: "bg-tomato", edge: "text-tomato" },
  { bg: "bg-ink", edge: "text-ink" },
]

const variants = {
  idle: { y: "112%", transition: { duration: 0 } },
  cover: (i) => ({ y: "0%", transition: { duration: 0.56, ease: EASE_IN_OUT, delay: i * STAGGER } }),
  reveal: (i) => ({
    y: "-112%",
    transition: { duration: 0.62, ease: EASE_IN_OUT, delay: (PANELS.length - 1 - i) * STAGGER },
  }),
}

/** Three torn-paper sheets (saffron, tomato, ink) that sweep over the page. */
export function PageCurtain({ state, onCovered, onRevealed }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "fixed inset-0 z-[100] overflow-hidden",
        state === "idle" ? "pointer-events-none invisible" : "pointer-events-auto",
      )}
    >
      {PANELS.map((p, i) => (
        <motion.div
          key={p.bg}
          custom={i}
          variants={variants}
          initial="idle"
          animate={state}
          onAnimationComplete={(def) => {
            // Ink lands last when covering; saffron leaves last when revealing.
            if (def === "cover" && i === PANELS.length - 1) onCovered?.()
            if (def === "reveal" && i === 0) onRevealed?.()
          }}
          className={cn("absolute inset-x-0 top-0 h-lvh will-change-transform", p.bg)}
        >
          <TornEdge className={cn("absolute inset-x-0 top-0 -translate-y-[calc(100%-1px)]", p.edge)} />
          <TornEdge className={cn("absolute inset-x-0 bottom-0 translate-y-[calc(100%-1px)] rotate-180", p.edge)} />
          {i === PANELS.length - 1 && (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-cream">
              <motion.div
                animate={state === "cover" ? { rotate: [0, -8, 6, 0], scale: [0.6, 1.08, 1] } : { scale: 1 }}
                transition={{ duration: 0.7, delay: 0.25, ease: "easeOut" }}
              >
                <LogoMark className="size-16 drop-shadow-[4px_4px_0_#ffde21]" />
              </motion.div>
              <span className="text-2xl font-extrabold tracking-tight">
                Cram<span className="text-tomato">Rumble</span>
              </span>
            </div>
          )}
        </motion.div>
      ))}
    </div>
  )
}
