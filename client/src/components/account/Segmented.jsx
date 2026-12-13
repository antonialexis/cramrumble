import { useId, useRef } from "react"
import { motion } from "motion/react"

import { SPRING } from "@/components/landing/motion-tokens"
import { cn } from "@/lib/utils"

/**
 * Neobrutalist segmented control (a radio group): a sliding volt thumb with an
 * ink border and hard shadow. Arrow keys move the choice, like native radios.
 */
export function Segmented({ value, onChange, options, label, className, size = "default" }) {
  const id = useId()
  const refs = useRef([])
  const index = options.findIndex((o) => o.value === value)

  const onKey = (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const next = (index + dir + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "grid gap-1 rounded-xl border-2 border-border bg-secondary-background p-1",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o, i) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-no-vfx
            onClick={() => !on && onChange(o.value)}
            onKeyDown={onKey}
            className={cn(
              "relative flex min-w-0 items-center justify-center gap-1.5 rounded-lg font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-secondary-background",
              size === "sm" ? "h-8 px-2 text-xs" : "h-10 px-2.5 text-sm",
              on ? "text-ink" : "text-foreground/70 hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                transition={SPRING}
                className="absolute inset-0 rounded-lg border-2 border-border bg-main shadow-brutal-sm"
              />
            )}
            <span className="relative flex min-w-0 items-center gap-1.5">
              {o.icon}
              <span className="truncate">{o.label}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
