import { useEffect, useRef, useState } from "react"
import { animate, motion, useReducedMotion } from "motion/react"

import { TimerIcon } from "@/components/icons"
import { EASE_OUT } from "@/components/landing/motion-tokens"
import { formatNumber } from "@/components/dashboard/format"
import { cn } from "@/lib/utils"

/** A number that counts up to its new value instead of jumping. */
export function Count({ value, className }) {
  const ref = useRef(null)
  const shown = useRef(value)
  const reduce = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el || shown.current === value) return
    if (reduce) {
      shown.current = value
      el.textContent = formatNumber(value)
      return
    }
    const controls = animate(shown.current, value, {
      duration: 0.9,
      ease: EASE_OUT,
      onUpdate: (v) => {
        shown.current = v
        el.textContent = formatNumber(v)
      },
    })
    return () => controls.stop()
  }, [value, reduce])
  return (
    <span ref={ref} className={cn("tabular", className)}>
      {formatNumber(value)}
    </span>
  )
}

/** Whole seconds left until `endsAt`, refreshed a few times a second. */
function useSecondsLeft(endsAt) {
  const read = () => (endsAt ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : null)
  const [left, setLeft] = useState(read)
  useEffect(() => {
    if (!endsAt) return
    const tick = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))
    tick()
    const id = setInterval(tick, 200)
    return () => clearInterval(id)
  }, [endsAt])
  return endsAt ? left : null
}

/** The question clock: a bar that drains across the top of the card. GPU-only (scaleX). */
export function TimerBar({ endsAt, totalSec, frozen, className }) {
  const reduce = useReducedMotion()
  // Read the clock once per mount; the card remounts for every question.
  const [mountedAt] = useState(() => Date.now())
  if (!endsAt || !totalSec) return null
  const remaining = Math.max(0, endsAt - mountedAt)
  const from = Math.min(1, remaining / (totalSec * 1000))
  return (
    <div aria-hidden="true" className={cn("h-2 overflow-hidden bg-border/10", className)}>
      <motion.div
        key={endsAt}
        className="h-full origin-left bg-main"
        initial={{ scaleX: from }}
        animate={frozen ? undefined : { scaleX: 0 }}
        transition={{ duration: reduce ? 0 : remaining / 1000, ease: "linear" }}
      />
    </div>
  )
}

/** Seconds left as a pill; turns urgent for the last five. */
export function Clock({ endsAt, frozen }) {
  const left = useSecondsLeft(frozen ? null : endsAt)
  const reduce = useReducedMotion()
  if (!endsAt) return null
  const urgent = !frozen && left != null && left <= 5
  return (
    <motion.span
      role="timer"
      aria-label={frozen ? "Time stopped" : `${left} seconds left`}
      animate={urgent && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={urgent ? { duration: 0.5, repeat: Infinity, repeatDelay: 0.5 } : { duration: 0.2 }}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-border px-3 text-sm font-bold tabular transition-colors",
        urgent ? "bg-tomato text-white" : "bg-secondary-background",
      )}
    >
      <TimerIcon className="size-4" />
      {frozen ? "0" : left}s
    </motion.span>
  )
}
