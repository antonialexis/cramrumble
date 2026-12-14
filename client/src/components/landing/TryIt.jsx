import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowRightIcon, CheckIcon, FlameIcon, LightbulbIcon, RotateCcwIcon, TimerIcon, XIcon } from "@/components/icons"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { toast } from "@/components/ui/toast"
import { partyPoints } from "@/lib/scoring"
import { cn } from "@/lib/utils"

import { EASE_OUT, SPRING } from "./motion-tokens"
import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"
import { Sticker } from "./parallax/Sticker"
import { useCountUp } from "./useCountUp"

const ROUND_MS = 20000

const DEMO = [
  {
    questionId: "demo-1",
    topic: "Economics",
    prompt: "If the price of a good rises and the quantity demanded barely changes, demand is…",
    options: ["Perfectly elastic", "Elastic", "Inelastic", "Unit elastic"],
    correctIndex: 2,
    explanation:
      "Inelastic demand means quantity responds weakly to price. Think insulin or petrol: people keep buying even when it costs more.",
  },
  {
    questionId: "demo-2",
    topic: "World History",
    prompt: "Which treaty formally ended the First World War with Germany?",
    options: ["Treaty of Paris", "Treaty of Versailles", "Treaty of Westphalia", "Treaty of Ghent"],
    correctIndex: 1,
    explanation:
      "Signed in June 1919, the Treaty of Versailles set Germany’s terms, including reparations and the War Guilt clause.",
  },
  {
    questionId: "demo-3",
    topic: "Chemistry",
    prompt: "What is the pH of a neutral solution at 25 °C?",
    options: ["0", "5", "7", "14"],
    correctIndex: 2,
    explanation:
      "At 25 °C pure water has equal H⁺ and OH⁻ concentrations of 10⁻⁷ mol/L, so pH = −log(10⁻⁷) = 7.",
  },
]

export function TryIt() {
  const reduce = useReducedMotion()
  const sectionRef = useRef(null)
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [lastPoints, setLastPoints] = useState(0)
  const [finished, setFinished] = useState(false)

  const q = DEMO[index]
  const revealed = selected !== null
  const elapsed = startedAt ? Math.min(ROUND_MS, now - startedAt) : 0
  const remainingMs = ROUND_MS - elapsed
  const scoreShown = useCountUp(score)

  // Start the clock once the card is on screen.
  useEffect(() => {
    if (startedAt || finished) return
    const el = sectionRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStartedAt(Date.now())
          setNow(Date.now())
        }
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [startedAt, finished])


  const answer = useCallback(
    (i) => {
      if (revealed || !startedAt || finished) return
      const left = Math.max(0, ROUND_MS - (Date.now() - startedAt))
      setSelected(i)
      if (i === q.correctIndex && left > 0) {
        const nextStreak = streak + 1
        const pts = partyPoints({ remainingMs: left, totalMs: ROUND_MS, streak: nextStreak })
        setStreak(nextStreak)
        setScore((s) => s + pts)
        setLastPoints(pts)
        toast.add({
          title: `+${pts} points`,
          description: nextStreak >= 2 ? `${nextStreak} in a row. That’s a power-up in Party Mode.` : "Speedy. Keep it going.",
          type: "success",
        })
      } else {
        setStreak(0)
        setLastPoints(0)
      }
    },
    [revealed, startedAt, finished, q.correctIndex, streak],
  )

  useEffect(() => {
    if (!startedAt || revealed || finished) return
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t - startedAt >= ROUND_MS) answer(-1)
    }, 100)
    return () => clearInterval(id)
  }, [startedAt, revealed, finished, answer])

  // 1–4 keyboard shortcuts while the card is focused-in or hovered.
  useEffect(() => {
    function onKey(e) {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      const el = sectionRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      const visible = r.top < window.innerHeight * 0.75 && r.bottom > window.innerHeight * 0.25
      if (!visible) return
      const n = Number(e.key)
      if (n >= 1 && n <= 4) answer(n - 1)
      if (e.key === "Enter" && revealed) next()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  function next() {
    if (index === DEMO.length - 1) {
      setFinished(true)
      return
    }
    setIndex((i) => i + 1)
    setSelected(null)
    setStartedAt(Date.now())
    setNow(Date.now())
  }

  function restart() {
    setIndex(0)
    setSelected(null)
    setScore(0)
    setStreak(0)
    setLastPoints(0)
    setFinished(false)
    setStartedAt(Date.now())
    setNow(Date.now())
  }

  const secondsLeft = Math.ceil(remainingMs / 1000)

  return (
    <section id="play" className="relative px-4 py-24 sm:px-6 lg:py-32">
      <Sticker tone="tomato" tilt={-8} speed={-0.3} className="top-28 left-[4%] hidden xl:block">
        <FlameIcon className="size-5 fill-main" aria-hidden="true" /> Streak ×3
      </Sticker>
      <Sticker tone="sky" tilt={6} speed={0.2} className="top-48 right-[5%] hidden xl:block">
        <TimerIcon className="size-5" aria-hidden="true" /> 20s a question
      </Sticker>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <AnimeHeading className="text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            Try a round right here.
          </AnimeHeading>
          <Reveal as="p" delay={0.2} className="mt-5 text-lg font-medium">
            Three questions, 20 seconds each, real Party Mode scoring.
            <span className="hidden sm:inline">
              {" "}Click an answer or press <Kbd>1</Kbd> to <Kbd>4</Kbd>.
            </span>
          </Reveal>
        </div>

        <Reveal variant="tilt" className="mx-auto mt-12 max-w-3xl">
          <div
            ref={sectionRef}
            data-tilt="2.5"
            data-glare
            className="rounded-[18px] border-2 border-border bg-surface p-5 shadow-brutal-xl sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Badge className="bg-main font-bold">
                  Question {index + 1} of {DEMO.length}
                </Badge>
                <Badge variant="neutral" className="font-semibold">
                  {q.topic}
                </Badge>
              </div>
              <div className="flex items-center gap-3">
                {streak >= 2 && (
                  <span className="flex items-center gap-1 font-extrabold text-tomato">
                    <FlameIcon className="size-5 fill-tomato" /> {streak}
                  </span>
                )}
                <span className="rounded-base border-2 border-border bg-ink px-3 py-1 font-extrabold text-main tabular">
                  {scoreShown.toLocaleString()} pts
                </span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {!finished ? (
                <motion.div
                  key={q.questionId}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40, filter: "blur(4px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40, filter: "blur(4px)" }}
                  transition={{ duration: 0.35, ease: EASE_OUT }}
                >
                  <div className="mt-6 flex items-start justify-between gap-4">
                    <p className="text-xl leading-snug font-extrabold sm:text-3xl">{q.prompt}</p>
                    <div
                      className={cn(
                        "grid size-14 shrink-0 place-items-center rounded-[12px] border-2 border-border bg-secondary-background text-2xl sm:size-16 sm:text-3xl font-extrabold shadow-shadow transition-colors duration-200 tabular",
                        !revealed && secondsLeft <= 5 && "bg-tomato text-white",
                      )}
                      role="timer"
                      aria-label={`${secondsLeft} seconds left`}
                    >
                      {revealed ? "–" : secondsLeft}
                    </div>
                  </div>

                  <div className="mt-4 h-3 overflow-hidden rounded-full border-2 border-border bg-secondary-background">
                    <div
                      className="h-full origin-left bg-ink"
                      style={{ transform: `scaleX(${revealed ? remainingMs / ROUND_MS : remainingMs / ROUND_MS})` }}
                    />
                  </div>

                  <div className="mt-6 grid gap-3 sm:grid-cols-2" role="group" aria-label="Answers">
                    {q.options.map((opt, i) => {
                      const isCorrect = i === q.correctIndex
                      const isPicked = i === selected
                      return (
                        <motion.button
                          key={opt}
                          type="button"
                          onClick={() => answer(i)}
                          disabled={revealed}
                          whileTap={revealed ? undefined : { scale: 0.97 }}
                          animate={
                            revealed && isPicked && !isCorrect && !reduce
                              ? { x: [0, -8, 8, -5, 5, 0] }
                              : { x: 0 }
                          }
                          transition={{ duration: 0.4 }}
                          className={cn(
                            "group flex min-h-16 items-center gap-3 rounded-[10px] border-2 border-border bg-secondary-background px-4 py-3 text-left text-lg font-bold shadow-shadow transition-[background-color,box-shadow,translate] duration-150 ease-(--ease-out-strong)",
                            !revealed && "hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-main hover:shadow-brutal-lg",
                            revealed && isCorrect && "bg-grass",
                            revealed && isPicked && !isCorrect && "bg-tomato text-white",
                            revealed && !isCorrect && !isPicked && "opacity-60 shadow-none",
                          )}
                        >
                          <Kbd className="h-7 min-w-7 text-sm">{i + 1}</Kbd>
                          <span className="flex-1">{opt}</span>
                          {revealed && isCorrect && <CheckIcon className="size-6 stroke-[3]" />}
                          {revealed && isPicked && !isCorrect && <XIcon className="size-6 stroke-[3]" />}
                        </motion.button>
                      )
                    })}
                  </div>

                  <AnimatePresence>
                    {revealed && (
                      <motion.div
                        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={SPRING}
                        className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end"
                      >
                        <Alert className="flex-1 bg-lime">
                          <LightbulbIcon />
                          <AlertTitle className="text-base">
                            {selected === q.correctIndex
                              ? `Correct, +${lastPoints} points`
                              : selected === -1
                                ? "Time’s up"
                                : "Not quite"}
                          </AlertTitle>
                          <AlertDescription className="text-base">{q.explanation}</AlertDescription>
                        </Alert>
                        <Button size="lg" className="h-12 font-bold" onClick={next}>
                          {index === DEMO.length - 1 ? "See result" : "Next question"}
                          <ArrowRightIcon />
                        </Button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : (
                <motion.div
                  key="done"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={SPRING}
                  className="mt-8 flex flex-col items-center gap-4 py-6 text-center"
                >
                  <p className="text-xl font-bold">You scored</p>
                  <p className="text-6xl font-extrabold tabular sm:text-7xl">{score.toLocaleString()}</p>
                  <p className="max-w-md font-medium">
                    Now imagine that with your own lecture notes and four friends trying to steal
                    your points.
                  </p>
                  <Button variant="neutral" onClick={restart} className="font-bold">
                    <RotateCcwIcon /> Play again
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
