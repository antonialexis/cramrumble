import { motion, useReducedMotion } from "motion/react"

import { CheckIcon, XIcon } from "@/components/icons"
import { EASE_OUT, SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { cn } from "@/lib/utils"

import { LETTERS } from "./constants"

/**
 * The four answers. Buttons sit in `optionOrder` (scrambled for some players)
 * but always report the canonical index, as SPEC §5.3 submit-answer expects.
 *
 * Tile states: open → locked (pressed into its shadow, ink) → revealed
 * (right answer lime, your miss tomato, the rest fade). 50/50 strikes two out.
 */
export function Answers({ options, optionOrder = [0, 1, 2, 3], eliminated = [], myAnswer, canAnswer, reveal, onPick }) {
  const reduce = useReducedMotion()
  const locked = myAnswer != null
  const maxCount = reveal ? Math.max(1, ...reveal.optionCounts) : 1

  return (
    <ul className="grid gap-3 @min-[36rem]/stage:grid-cols-2" aria-label="Answers">
      {optionOrder.map((index, position) => {
        const out = eliminated.includes(index)
        const mine = myAnswer === index
        const right = reveal && reveal.correctIndex === index
        const missed = reveal && mine && !right
        const count = reveal?.optionCounts[index] ?? 0
        const disabled = !!reveal || locked || out || !canAnswer
        const faded = (reveal && !right && !mine) || (!reveal && locked && !mine) || out

        return (
          <motion.li
            key={index}
            layout={!reduce}
            transition={{ ...SPRING, delay: locked || reveal ? 0 : position * 0.05 }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18 }}
            animate={{ opacity: faded ? (out ? 0.4 : 0.55) : !reveal && !canAnswer ? 0.7 : 1, y: 0 }}
            className="min-w-0"
          >
            <button
              type="button"
              disabled={disabled}
              aria-pressed={mine}
              aria-label={`${LETTERS[position]}: ${options[index]}${out ? " (removed by 50/50)" : ""}${right ? " — correct answer" : ""}${missed ? " — your answer, wrong" : ""}`}
              onClick={() => onPick(index)}
              className={cn(
                "group relative flex min-h-[4.5rem] w-full items-center gap-3 overflow-hidden rounded-xl border-2 border-border px-3 py-3 text-left transition-[transform,box-shadow,background-color,color] duration-200 ease-out @min-[36rem]/stage:min-h-24 @min-[36rem]/stage:px-4",
                "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2",
                right
                  ? "bg-lime text-ink shadow-shadow"
                  : missed
                    ? "bg-tomato text-white shadow-shadow"
                    : mine
                      ? "translate-x-boxShadowX translate-y-boxShadowY bg-ink text-cream shadow-none dark:bg-cream dark:text-ink"
                      : "bg-surface shadow-shadow",
                !disabled && "cursor-pointer hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none active:bg-main/30",
                disabled && !mine && !right && !missed && "cursor-default",
              )}
            >
              <span
                className={cn(
                  "relative grid size-10 shrink-0 place-items-center rounded-lg border-2 border-border font-display text-lg font-bold transition-colors",
                  right || missed ? "bg-cream text-ink" : mine ? "bg-main text-ink" : "bg-secondary-background",
                )}
              >
                {right ? (
                  <motion.span initial={reduce ? false : { scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={SPRING_PLAYFUL}>
                    <CheckIcon className="size-5" strokeWidth={3} />
                  </motion.span>
                ) : missed || out ? (
                  <XIcon className="size-5" strokeWidth={3} />
                ) : (
                  LETTERS[position]
                )}
              </span>
              <span className={cn("min-w-0 flex-1 text-base leading-snug font-semibold @min-[36rem]/stage:text-lg", out && "line-through decoration-2")}>
                {options[index]}
              </span>
              {reveal && (
                <motion.span
                  initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ ...SPRING_PLAYFUL, delay: 0.15 }}
                  className={cn("shrink-0 rounded-full border-2 border-border px-2 text-xs leading-5 font-bold tabular", right || missed ? "bg-cream text-ink" : "bg-surface text-foreground")}
                  aria-hidden="true"
                >
                  {count}
                </motion.span>
              )}
              {reveal && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1.5 origin-left bg-border/70"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: count / maxCount }}
                  transition={{ duration: reduce ? 0 : 0.6, ease: EASE_OUT, delay: 0.1 }}
                />
              )}
            </button>
          </motion.li>
        )
      })}
    </ul>
  )
}
