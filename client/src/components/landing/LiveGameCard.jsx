import { useEffect, useReducer, useRef } from "react"
import { AnimatePresence, LayoutGroup, motion, useInView, useReducedMotion } from "motion/react"
import { CheckIcon, CrownIcon, FlameIcon, TimerIcon, ZapIcon } from "@/components/icons"

import { avatarSrc } from "@/lib/avatars"
import { partyPoints } from "@/lib/scoring"
import { cn } from "@/lib/utils"

import { SPRING } from "./motion-tokens"
import { useCountUp } from "./useCountUp"

const TICK_MS = 500
const QUESTION_TICKS = 12 // 6s of real time, shown as a 20s round
const REVEAL_TICKS = 7
const ROUND_MS = 20000

const QUESTIONS = [
  {
    topic: "Cell Biology",
    prompt: "Which organelle produces most of a cell's ATP?",
    options: ["Ribosome", "Mitochondrion", "Golgi body", "Lysosome"],
    correct: 1,
  },
  {
    topic: "Calculus",
    prompt: "What is the derivative of x²?",
    options: ["x", "2x", "x³ / 3", "2"],
    correct: 1,
  },
  {
    topic: "Philosophy",
    prompt: "Who wrote The Republic?",
    options: ["Aristotle", "Socrates", "Plato", "Homer"],
    correct: 2,
  },
  {
    topic: "Photosynthesis",
    prompt: "Which gas do plants absorb to make glucose?",
    options: ["Oxygen", "Nitrogen", "Carbon dioxide", "Helium"],
    correct: 2,
  },
]

const PLAYERS = [
  { id: "ava", name: "Ava", bg: "e4eebf" },
  { id: "marco", name: "Marco", bg: "d6e6f2" },
  { id: "priya", name: "Priya", bg: "f6e7a8" },
  { id: "jun", name: "Jun", bg: "f1d3d1" },
]

// When (tick) each player answers and what they pick, per question.
const PLANS = [
  { ava: [3, 1], marco: [2, 1], priya: [6, 0], jun: [8, 1] },
  { ava: [4, 1], marco: [3, 1], priya: [2, 1], jun: [7, 3] },
  { ava: [5, 0], marco: [2, 2], priya: [4, 2], jun: [3, 2] },
  { ava: [2, 2], marco: [6, 1], priya: [3, 2], jun: [5, 2] },
]

const START_SCORES = { ava: 2140, marco: 1980, priya: 2310, jun: 1720 }
const START_STREAKS = { ava: 1, marco: 1, priya: 0, jun: 1 }

const POWERUP_LABEL = {
  fifty_fifty: "50 / 50",
  double_points: "Double Points",
  scramble_options: "Scramble",
  steal_points: "Steal Points",
}
const POWERUP_CYCLE = ["double_points", "fifty_fifty", "steal_points", "scramble_options"]

const initialState = {
  tick: 0,
  q: 0,
  scores: START_SCORES,
  streaks: START_STREAKS,
  gains: {},
  event: null,
  eventCount: 0,
}

function reducer(state) {
  const tick = state.tick + 1

  if (tick === QUESTION_TICKS) {
    const question = QUESTIONS[state.q]
    const plan = PLANS[state.q]
    const scores = { ...state.scores }
    const streaks = { ...state.streaks }
    const gains = {}
    let event = null
    let eventCount = state.eventCount

    for (const p of PLAYERS) {
      const [at, pick] = plan[p.id]
      if (pick === question.correct) {
        streaks[p.id] += 1
        const remainingMs = ((QUESTION_TICKS - at) / QUESTION_TICKS) * ROUND_MS
        const pts = partyPoints({ remainingMs, totalMs: ROUND_MS, streak: streaks[p.id] })
        scores[p.id] += pts
        gains[p.id] = pts
        // Spec: every even streak earns a power-up.
        if (!event && streaks[p.id] % 2 === 0) {
          event = { player: p.name, powerUp: POWERUP_CYCLE[eventCount % POWERUP_CYCLE.length] }
          eventCount += 1
        }
      } else {
        streaks[p.id] = 0
        gains[p.id] = 0
      }
    }
    return { ...state, tick, scores, streaks, gains, event, eventCount }
  }

  if (tick >= QUESTION_TICKS + REVEAL_TICKS) {
    const q = (state.q + 1) % QUESTIONS.length
    const restart = q === 0
    return {
      ...state,
      tick: 0,
      q,
      gains: {},
      event: null,
      scores: restart ? START_SCORES : state.scores,
      streaks: restart ? START_STREAKS : state.streaks,
    }
  }

  return { ...state, tick }
}

export function LiveGameCard({ className }) {
  const ref = useRef(null)
  const inView = useInView(ref, { margin: "0px 0px -10% 0px" })
  const reduce = useReducedMotion()
  const [state, step] = useReducer(reducer, initialState)

  useEffect(() => {
    if (!inView) return
    const id = setInterval(step, TICK_MS)
    return () => clearInterval(id)
  }, [inView])

  const question = QUESTIONS[state.q]
  const plan = PLANS[state.q]
  const revealed = state.tick >= QUESTION_TICKS
  const secondsLeft = revealed
    ? 0
    : Math.max(0, Math.ceil(((QUESTION_TICKS - state.tick) / QUESTION_TICKS) * 20))
  const answeredIds = PLAYERS.filter((p) => plan[p.id][0] <= state.tick).map((p) => p.id)
  const ranked = [...PLAYERS].sort((a, b) => state.scores[b.id] - state.scores[a.id])

  return (
    <div ref={ref} className={cn("relative", className)}>
      <p className="sr-only">
        Animated preview of a live Party Mode round: four players answer a question against a timer,
        the correct answer is revealed, and the leaderboard re-sorts by score.
      </p>

      <div aria-hidden="true" className="relative">
        {/* App window */}
        <div className="relative z-10 overflow-hidden rounded-2xl border-2 border-border bg-surface shadow-brutal-xl">
          {/* Chrome */}
          <div className="flex h-12 items-center gap-3 border-b-2 border-border bg-main px-4">
            <div className="flex shrink-0 gap-1.5">
              <span className="size-3 rounded-full border-2 border-border bg-tomato" />
              <span className="size-3 rounded-full border-2 border-border bg-main" />
              <span className="size-3 rounded-full border-2 border-border bg-grass" />
            </div>
            <span className="hidden h-6 w-44 items-center rounded-md border-2 border-border bg-surface px-2.5 text-[11px] font-semibold sm:flex">
              Room QZ7K4M
            </span>
            <span className="min-w-0 flex-1 truncate pr-24 text-xs font-bold sm:pr-44 sm:text-center">
              Party mode · Q{state.q + 3}
              <span className="text-foreground/55">/10</span>
            </span>
          </div>

          <div className="grid md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            {/* Question */}
            <div className="p-4 sm:p-6">
              <div className="min-h-[5.25rem] sm:min-h-[5.5rem]">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.div
                    key={state.q}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, filter: "blur(4px)" }}
                    transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                    className="min-w-0"
                  >
                    <span className="inline-block rounded-full border-2 border-border bg-lime px-2 py-0.5 text-[11px] font-bold">{question.topic}</span>
                    <p className="mt-2 font-display text-lg leading-snug font-bold tracking-[-0.02em] sm:text-[1.4rem]">
                      {question.prompt}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* time bar */}
              <div className="mt-3 h-2.5 overflow-hidden rounded-full border-2 border-border bg-secondary-background">
                <div
                  className="h-full origin-left bg-ink transition-transform ease-linear"
                  style={{
                    transform: `scaleX(${revealed ? 0 : 1 - state.tick / QUESTION_TICKS})`,
                    transitionDuration: state.tick === 0 ? "0ms" : `${TICK_MS}ms`,
                  }}
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-2.5">
                {question.options.map((opt, i) => {
                  const isCorrect = i === question.correct
                  const pickers = PLAYERS.filter((p) => plan[p.id][1] === i)
                  return (
                    <div
                      key={`${state.q}-${i}`}
                      className={cn(
                        "relative flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border-2 border-border bg-surface px-2.5 py-2 text-[13px] font-medium transition-[background-color,border-color,color] duration-300 ease-(--ease-out-strong) sm:px-3 sm:text-sm",
                        revealed && isCorrect && "-translate-y-0.5 bg-grass text-ink shadow-shadow",
                        revealed && !isCorrect && pickers.length > 0 && "bg-tomato/20",
                        revealed && !isCorrect && "text-foreground/45",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-md border-2 border-border bg-main text-xs font-bold transition-colors duration-300",
                          revealed && isCorrect && "bg-grass text-ink",
                        )}
                      >
                        {revealed && isCorrect ? <CheckIcon className="size-3.5 stroke-[3]" /> : "ABCD"[i]}
                      </span>
                      <span className="min-w-0 leading-tight break-words hyphens-auto">{opt}</span>
                      <AnimatePresence>
                        {revealed && pickers.length > 0 && (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ ...SPRING, delay: 0.05 * i }}
                            className="ml-auto flex -space-x-2"
                          >
                            {pickers.map((p) => (
                              <img
                                key={p.id}
                                src={avatarSrc(p.name)}
                                style={{ backgroundColor: `#${p.bg}` }}
                                alt=""
                                className="size-6 rounded-full bg-surface ring-2 ring-cream"
                              />
                            ))}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Leaderboard */}
            <div className="border-t-2 border-border bg-secondary-background p-4 sm:p-6 md:border-t-0 md:border-l-2">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">Leaderboard</span>
                <span className="text-xs text-muted tabular">
                  {revealed ? "Round results" : `${answeredIds.length}/4 answered`}
                </span>
              </div>
              <LayoutGroup>
                <ol className="flex flex-col gap-1.5">
                  {ranked.map((p, idx) => (
                    <motion.li
                      key={p.id}
                      layout={!reduce}
                      transition={SPRING}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg border-2 border-border bg-surface px-2 py-1.5",
                        idx === 0 && "bg-main",
                      )}
                    >
                      <span className="w-4 text-center text-xs font-semibold text-foreground/60 tabular">{idx + 1}</span>
                      <span className="relative">
                        <img
                          src={avatarSrc(p.name)}
                          style={{ backgroundColor: `#${p.bg}` }}
                          alt=""
                          className="size-7 rounded-full border-2 border-border"
                        />
                        {idx === 0 && (
                          <CrownIcon className="absolute -top-2 -right-1.5 size-3.5 rotate-12 fill-cream stroke-[2.25]" />
                        )}
                      </span>
                      <span className="text-sm font-medium">{p.name}</span>
                      {state.streaks[p.id] >= 2 && (
                        <span className="flex items-center gap-0.5 text-xs font-semibold text-tomato">
                          <FlameIcon className="size-3.5 fill-tomato" />
                          {state.streaks[p.id]}
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-2">
                        <AnimatePresence mode="popLayout">
                          {!revealed && answeredIds.includes(p.id) && (
                            <motion.span
                              key="check"
                              initial={{ scale: 0.6, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.8, opacity: 0 }}
                              transition={SPRING}
                              className="grid size-5 place-items-center rounded-full border-2 border-border bg-lime"
                            >
                              <CheckIcon className="size-2.5 stroke-[3.5]" />
                            </motion.span>
                          )}
                          {revealed && state.gains[p.id] > 0 && (
                            <motion.span
                              key="gain"
                              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={SPRING}
                              className="rounded-md border-2 border-border bg-grass px-1.5 text-xs font-bold tabular"
                            >
                              +{state.gains[p.id]}
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <Score value={state.scores[p.id]} />
                      </span>
                    </motion.li>
                  ))}
                </ol>
              </LayoutGroup>
            </div>
          </div>
        </div>

        {/* Corner chip: the round clock, hanging off the window's edge */}
        <div
          className={cn(
            "absolute -top-4 right-3 z-20 flex rotate-[3deg] items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-semibold shadow-brutal-lg transition-colors duration-300 sm:-top-5 sm:-right-5 sm:px-4 sm:py-2.5",
            secondsLeft <= 5 && !revealed
              ? "border-tomato bg-tomato text-white"
              : "border-border bg-surface text-foreground",
          )}
        >
          <TimerIcon className="size-4" />
          <span className="tabular">{String(secondsLeft).padStart(2, "0")}s</span>
          <span className="font-medium opacity-70">left</span>
        </div>

        {/* Power-up earned chip */}
        <AnimatePresence>
          {revealed && state.event && (
            <motion.div
              key={`${state.q}-${state.event.player}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
              transition={SPRING}
              className="absolute -bottom-4 left-4 z-30 flex items-center gap-2 rounded-xl border-2 border-border bg-periwinkle px-3 py-2 text-sm font-bold text-ink shadow-shadow sm:-bottom-5 sm:left-6"
            >
              <ZapIcon className="size-4 fill-main" />
              {state.event.player} earned {POWERUP_LABEL[state.event.powerUp]}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Score({ value }) {
  const display = useCountUp(value)
  return <span className="w-14 text-right text-sm font-semibold tabular">{display.toLocaleString()}</span>
}
