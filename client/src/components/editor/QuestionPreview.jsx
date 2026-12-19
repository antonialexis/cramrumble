import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { CheckIcon, EyeIcon, EyeOffIcon, LightbulbIcon } from "@/components/icons"
import { EASE_OUT, SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { LETTERS } from "./draft"

/**
 * The question as a player meets it: the prompt and four answers, then the
 * reveal (right answer + explanation) that `question-revealed` brings.
 */
export function QuestionPreview({ question, index, total }) {
  const reduce = useReducedMotion()
  const [revealed, setRevealed] = useState(false)
  const { prompt, options, correctIndex, topic, explanation } = question

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="relative overflow-hidden rounded-2xl border-2 border-border bg-ink p-4 text-cream shadow-brutal-lg sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border-2 border-border bg-lime px-2.5 py-0.5 text-xs font-bold text-ink tabular">
            Q{index + 1} / {total}
          </span>
          {topic.trim() && (
            <span className="max-w-48 truncate rounded-full border-2 border-cream/30 px-2.5 py-0.5 text-xs font-bold text-cream/80">
              {topic.trim()}
            </span>
          )}
          <span className="ml-auto rounded-full border-2 border-border bg-tomato px-2.5 py-0.5 text-xs font-bold text-white tabular">
            0:20
          </span>
        </div>

        <p className={cn("mt-5 text-xl leading-snug font-semibold text-balance sm:text-2xl", !prompt.trim() && "text-cream/40")}>
          {prompt.trim() || "Your question shows up here."}
        </p>

        <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
          {options.map((o, i) => {
            const right = revealed && correctIndex === i
            const dim = revealed && correctIndex !== null && correctIndex !== i
            return (
              <motion.li
                key={i}
                animate={right && !reduce ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
                className={cn(
                  "flex min-w-0 items-center gap-3 rounded-xl border-2 border-border p-2.5 font-semibold transition-[background-color,opacity] duration-300",
                  right ? "bg-lime text-ink" : "bg-ink-soft text-cream",
                  dim && "opacity-45",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg border-2 font-display text-sm font-bold",
                    right ? "border-border bg-ink text-main" : "border-cream/25 bg-ink text-cream",
                  )}
                >
                  {right ? <CheckIcon className="size-4" strokeWidth={3} /> : LETTERS[i]}
                </span>
                <span className={cn("min-w-0 break-words", !o.trim() && "text-cream/35")}>{o.trim() || `Answer ${LETTERS[i]}`}</span>
              </motion.li>
            )
          })}
        </ul>
      </div>

      <AnimatePresence initial={false}>
        {revealed && (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            <div className="flex gap-3 rounded-xl border-2 border-border bg-secondary-background p-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-border bg-main text-ink">
                <LightbulbIcon className="size-4" />
              </span>
              <p className={cn("min-w-0 font-medium break-words", !explanation.trim() && "text-foreground/50")}>
                {explanation.trim() || "No explanation yet. Players will see an empty card here."}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground/60">
          {correctIndex === null ? "No right answer marked yet." : "This is what players see on their screens."}
        </p>
        <Button variant="neutral" className="font-bold" onClick={() => setRevealed((r) => !r)}>
          {revealed ? <EyeOffIcon /> : <EyeIcon />} {revealed ? "Hide answer" : "Reveal answer"}
        </Button>
      </div>
    </div>
  )
}
