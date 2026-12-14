import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ChevronsUpIcon, HandCoinsIcon, ScissorsIcon, ShuffleIcon } from "@/components/icons"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import { EASE_OUT, SPRING_PLAYFUL } from "./motion-tokens"
import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"

const POWERUPS = [
  {
    id: "fifty_fifty",
    name: "50 / 50",
    icon: ScissorsIcon,
    color: "bg-sky",
    target: "Self",
    short: "Two wrong answers vanish.",
    long: "Use it mid-question and two incorrect options disappear from your screen. Your odds just doubled.",
  },
  {
    id: "double_points",
    name: "Double Points",
    icon: ChevronsUpIcon,
    color: "bg-lime",
    target: "Self",
    short: "This round counts twice.",
    long: "Activate before you answer and whatever you score this question, speed and streak bonus included, is multiplied by two.",
  },
  {
    id: "scramble_options",
    name: "Scramble",
    icon: ShuffleIcon,
    color: "bg-periwinkle",
    target: "A rival",
    short: "Shuffle someone’s buttons.",
    long: "Pick a rival and their four answer buttons get reshuffled. The answer doesn’t change, but their muscle memory does.",
  },
  {
    id: "steal_points",
    name: "Steal Points",
    icon: HandCoinsIcon,
    color: "bg-tomato",
    target: "A rival",
    short: "Take 20% of their last round.",
    long: "Swipe 20% of the points a rival earned last round, straight onto your score. Only works if they actually scored.",
  },
]

const FAN = [
  { rotate: -14, x: 36, y: 26 },
  { rotate: -5, x: 12, y: 4 },
  { rotate: 5, x: -12, y: 4 },
  { rotate: 14, x: -36, y: 26 },
]

export function PowerUps() {
  const [active, setActive] = useState("steal_points")
  const [dealt, setDealt] = useState(false)
  const [interacted, setInteracted] = useState(false)
  const reduce = useReducedMotion()
  const current = POWERUPS.find((p) => p.id === active)

  return (
    <section id="powerups" className="relative overflow-hidden px-4 py-24 sm:px-6 lg:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="min-w-0">
          <AnimeHeading className="text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            Answer two in a row. Get a weapon.
          </AnimeHeading>
          <Reveal>
            <p className="mt-5 max-w-md text-lg font-medium">
              In Party Mode, every even streak drops a random power-up into your hand. Hold up to
              two, and play them while the question is live.
            </p>
          </Reveal>

          <div className="mt-8 min-h-56">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: -16, filter: "blur(4px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: 12, filter: "blur(4px)" }}
                transition={{ duration: 0.3, ease: EASE_OUT }}
                className={cn("rounded-[14px] border-2 border-border p-5 shadow-brutal-lg", current.color)}
                aria-live="polite"
              >
                <div className="flex items-center gap-3">
                  <current.icon className="size-7" />
                  <h3 className="text-2xl font-extrabold">{current.name}</h3>
                  <Badge variant="neutral" className="ml-auto font-bold">
                    Target: {current.target}
                  </Badge>
                </div>
                <p className="mt-3 text-lg font-medium">{current.long}</p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <motion.div
          className="relative flex min-w-0 justify-center py-10"
          role="group"
          aria-label="Power-up cards"
          onViewportEnter={() => setDealt(true)}
          viewport={{ once: true, margin: "0px 0px -15% 0px" }}
        >
          {POWERUPS.map((p, i) => {
            const isActive = p.id === active
            return (
              <Tooltip key={p.id}>
                <TooltipTrigger
                  render={
                    <motion.button
                      type="button"
                      onClick={() => {
                        setActive(p.id)
                        setInteracted(true)
                      }}
                      aria-pressed={isActive}
                      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 140, rotate: 0 }}
                      animate={
                        dealt
                          ? { opacity: 1, y: FAN[i].y + (isActive ? -36 : 0), rotate: isActive ? 0 : FAN[i].rotate }
                          : reduce
                            ? { opacity: 0 }
                            : { opacity: 0, y: 140, rotate: 0 }
                      }
                      whileHover={reduce || !dealt ? undefined : { y: FAN[i].y - (isActive ? 44 : 18) }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ ...SPRING_PLAYFUL, delay: interacted ? 0 : 0.15 + i * 0.07 }}
                      style={{ x: FAN[i].x, zIndex: isActive ? 20 : 10 - Math.abs(i - 1.5) }}
                      className={cn(
                        "relative -mx-5 flex h-52 w-28 shrink-0 flex-col justify-between rounded-[14px] border-2 border-border p-2.5 text-left sm:-mx-3 sm:h-64 sm:w-36 sm:p-3 md:-mx-2 md:h-72 md:w-44 md:p-4 lg:-mx-1 lg:h-80 lg:w-48",
                        p.color,
                        isActive ? "shadow-brutal-xl" : "shadow-brutal-lg",
                      )}
                    />
                  }
                >
                  <span className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold tracking-wide uppercase sm:text-xs">Power-up</span>
                    <span className="grid size-7 place-items-center rounded-full border-2 border-border bg-surface text-xs font-extrabold">
                      {i + 1}
                    </span>
                  </span>
                  <span className="grid place-items-center">
                    <span className="grid size-12 place-items-center rounded-full border-2 border-border bg-surface shadow-shadow sm:size-14 md:size-20">
                      <p.icon className="size-6 sm:size-8 md:size-10" />
                    </span>
                  </span>
                  <span>
                    <span className="block text-base leading-tight font-extrabold sm:text-lg md:text-xl">{p.name}</span>
                    <span className="mt-1 hidden text-sm leading-snug font-semibold md:block">{p.short}</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="font-semibold">
                  {p.short}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </motion.div>
      </div>
    </section>
  )
}

