import { useEffect, useReducer, useRef } from "react"
import { AnimatePresence, LayoutGroup, motion, useInView, useReducedMotion } from "motion/react"
import { CheckIcon, CrownIcon, FlameIcon, TimerIcon, ZapIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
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
  { id: "ava", name: "Ava", bg: "dcf55c" },
  { id: "marco", name: "Marco", bg: "7ccbe0" },
  { id: "priya", name: "Priya", bg: "ffde21" },
  { id: "jun", name: "Jun", bg: "f9b4b4" },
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

      <div aria-hidden="true" data-tilt="4" className="relative">
        {/* Question card */}
        <div data-glare className="relative z-10 rounded-[14px] border-2 border-border bg-cream p-4 shadow-brutal-xl sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge className="bg-lime font-bold">Room QZ7K4M</Badge>
              <Badge variant="neutral" className="font-semibold">
                Party mode
              </Badge>
            </div>
            <span className="text-xs font-bold tabular">
              Q{state.q + 3}
              <span className="text-foreground/60">/10</span>
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={state.q}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, filter: "blur(4px)" }}
                transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                className="min-w-0"
              >
                <span className="text-xs font-bold tracking-wide text-tomato uppercase">
                  {question.topic}
                </span>
                <p className="mt-1 text-lg leading-snug font-bold sm:text-xl">{question.prompt}</p>
              </motion.div>
            </AnimatePresence>

            <div
              className={cn(
                "flex shrink-0 flex-col items-center rounded-base border-2 border-border bg-secondary-background px-2.5 py-1.5 shadow-shadow transition-colors duration-200",
                secondsLeft <= 5 && !revealed && "bg-tomato text-white",
              )}
            >
              <TimerIcon className="size-3.5" />
              <span className="text-2xl leading-none font-extrabold tabular">
                {String(secondsLeft).padStart(2, "0")}
              </span>
            </div>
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

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {question.options.map((opt, i) => {
              const isCorrect = i === question.correct
              const pickers = PLAYERS.filter((p) => plan[p.id][1] === i)
              return (
                <div
                  key={`${state.q}-${i}`}
                  className={cn(
                    "relative flex min-h-14 min-w-0 items-center gap-2 rounded-base border-2 border-border bg-secondary-background px-2.5 py-2 text-[13px] font-semibold sm:px-3 sm:text-sm transition-[background-color,transform,box-shadow] duration-300 ease-(--ease-out-strong)",
                    revealed && isCorrect && "-translate-y-0.5 bg-grass text-ink shadow-shadow",
                    revealed && !isCorrect && pickers.length > 0 && "bg-tomato/25",
                    revealed && !isCorrect && "text-foreground/60",
                  )}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-[4px] border-2 border-border bg-main text-xs font-extrabold">
                    {"ABCD"[i]}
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
                            className="size-6 rounded-full border-2 border-border bg-cream"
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

        {/* Leaderboard card */}
        <div className="relative z-20 -mt-6 ml-auto w-[88%] rotate-[-1.5deg] rounded-[14px] border-2 border-border bg-secondary-background p-3 shadow-brutal-lg sm:-mt-8 sm:w-[78%] sm:p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-extrabold">Leaderboard</span>
            <span className="text-xs font-semibold text-foreground/70 tabular">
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
                    "flex items-center gap-2.5 rounded-base border-2 border-border bg-cream px-2 py-1.5",
                    idx === 0 && "bg-main",
                  )}
                >
                  <span className="w-4 text-center text-xs font-extrabold tabular">{idx + 1}</span>
                  <span className="relative">
                    <img
                      src={avatarSrc(p.name)}
                      style={{ backgroundColor: `#${p.bg}` }}
                      alt=""
                      className="size-8 rounded-full border-2 border-border bg-cream"
                    />
                    {idx === 0 && (
                      <CrownIcon className="absolute -top-2.5 -right-1.5 size-4 rotate-12 fill-main stroke-[2.5]" />
                    )}
                  </span>
                  <span className="text-sm font-bold">{p.name}</span>
                  {state.streaks[p.id] >= 2 && (
                    <span className="flex items-center gap-0.5 text-xs font-bold text-tomato">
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
                          <CheckIcon className="size-3 stroke-[3.5]" />
                        </motion.span>
                      )}
                      {revealed && state.gains[p.id] > 0 && (
                        <motion.span
                          key="gain"
                          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={SPRING}
                          className="rounded-[4px] border-2 border-border bg-grass px-1.5 text-xs font-extrabold tabular"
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

        {/* Power-up earned chip */}
        <AnimatePresence>
          {revealed && state.event && (
            <motion.div
              key={`${state.q}-${state.event.player}`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24, rotate: 6, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, rotate: 3, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.97 }}
              transition={SPRING}
              className="absolute top-[42%] -right-3 z-30 flex items-center gap-2 rounded-base border-2 border-border bg-periwinkle px-3 py-2 text-sm font-bold shadow-shadow sm:-right-8"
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
  return <span className="w-14 text-right text-sm font-extrabold tabular">{display.toLocaleString()}</span>
}
