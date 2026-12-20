import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { BookOpenIcon, ChevronDownIcon, PartyPopperIcon, RepeatIcon, SwordsIcon, TimerIcon } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { avatarSrc } from "@/lib/avatars"
import { CRAM_POINTS, partyPoints, speedScore, streakBonus } from "@/lib/scoring"
import { cn } from "@/lib/utils"

import { EASE_OUT, SPRING } from "./motion-tokens"
import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"
import { useCountUp } from "./useCountUp"

const MODES = [
  {
    value: "cram",
    label: "Cram",
    icon: BookOpenIcon,
    color: "bg-lime",
    title: "Cram Mode",
    pitch: "Untimed and calm. Read every explanation before moving on.",
    rules: [
      "No timer, so nobody gets rushed",
      `${CRAM_POINTS} points per correct answer, accuracy only`,
      "The host reveals and advances when the room is ready",
      "Works solo: host a room of one the night before the exam",
    ],
  },
  {
    value: "party",
    label: "Party",
    icon: PartyPopperIcon,
    color: "bg-main",
    title: "Party Mode",
    pitch: "Fast answers score more. Streaks earn power-ups you can use on friends.",
    rules: [
      "20-second rounds by default (10 to 60 if you change it)",
      "Correct answers score 500 to 1,000 depending on speed",
      "Streaks add up to +500 on top",
      "Every second answer in a row earns a power-up",
    ],
  },
  {
    value: "team",
    label: "Team Battle",
    icon: SwordsIcon,
    color: "bg-tomato",
    title: "Team Battle",
    pitch: "Red vs Blue relay. One runner per team answers each question.",
    rules: [
      "Players split into Red and Blue, and can switch in the lobby",
      "Each question, the next runner on each team steps up",
      "Teammates spectate and cheer, no backseat answering",
      "Speed and streak scoring, added to the team total",
    ],
  },
]

export function Modes() {
  const [mode, setMode] = useState("party")
  const reduce = useReducedMotion()

  return (
    <section id="modes" className="relative bg-surface px-4 py-24 sm:px-6 lg:py-32">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-2 border-b-2 border-border bg-ink" />
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <AnimeHeading className="max-w-2xl text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            Same quiz. Three ways to play it.
          </AnimeHeading>
          <Reveal as="p" delay={0.25} className="max-w-sm text-lg font-medium">
            Quizzes aren’t locked to a mode. Pick one when you open the room.
          </Reveal>
        </div>

        <Tabs value={mode} onValueChange={setMode} className="mt-12">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-2 border-0 bg-transparent p-0 sm:w-auto">
            {MODES.map((m) => (
              <TabsTrigger
                key={m.value}
                value={m.value}
                className="h-12 border-2 border-border bg-secondary-background px-5 text-base shadow-shadow transition-[transform,box-shadow,background-color] duration-200 ease-(--ease-out-strong) hover:-translate-y-0.5 data-active:translate-x-boxShadowX data-active:translate-y-boxShadowY data-active:bg-main data-active:text-ink data-active:shadow-none"
              >
                <m.icon className="size-5!" />
                {m.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {MODES.map((m) => (
            <TabsContent key={m.value} value={m.value} className="mt-8">
              <AnimatePresence mode="wait">
                {mode === m.value && (
                  <motion.div
                    key={m.value}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.45, ease: EASE_OUT }}
                    className="grid gap-6 rounded-[16px] border-2 border-border bg-secondary-background p-5 shadow-brutal-xl sm:p-8 lg:grid-cols-[1fr_1.15fr] lg:gap-10"
                  >
                    <div className="flex flex-col">
                      <span className={cn("grid size-14 place-items-center rounded-[12px] border-2 border-border shadow-shadow", m.color, m.value === "team" ? "text-white" : "text-ink")}>
                        <m.icon className="size-7" />
                      </span>
                      <h3 className="mt-5 text-3xl font-extrabold sm:text-4xl">{m.title}</h3>
                      <p className="mt-3 text-lg font-medium">{m.pitch}</p>
                      <ul className="mt-6 flex flex-col gap-3">
                        {m.rules.map((r) => (
                          <li key={r} className="flex items-start gap-3 font-semibold">
                            <span className={cn("mt-1.5 size-3 shrink-0 rotate-45 border-2 border-border", m.color)} />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="min-w-0">
                      {m.value === "cram" && <CramDemo />}
                      {m.value === "party" && <PartyCalculator />}
                      {m.value === "team" && <TeamRelay />}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  )
}

function CramDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex h-full flex-col gap-4 rounded-[12px] border-2 border-border bg-lime p-5 text-ink">
      <span className="text-xs font-bold tracking-wide uppercase">Reveal · Thermodynamics</span>
      <p className="text-xl font-bold">In an isolated system, what happens to total entropy over time?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {["It decreases", "It stays constant or increases", "It drops to zero", "It oscillates"].map((o, i) => (
          <div
            key={o}
            className={cn(
              "rounded-base border-2 border-border px-3 py-2.5 font-semibold transition-colors",
              i === 1
                ? "bg-grass text-ink shadow-shadow"
                : "bg-cream/85 text-ink/70 dark:bg-[#35353d] dark:text-cream/80",
            )}
          >
            {o}
          </div>
        ))}
      </div>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger
          render={<Button variant="neutral" className="w-full justify-between bg-cream font-bold text-ink hover:bg-white dark:bg-[#35353d] dark:text-cream dark:hover:bg-[#41414b]" />}
        >
          Why is that right?
          <ChevronDownIcon className={cn("transition-transform duration-200", open && "rotate-180")} />
        </CollapsibleTrigger>
        <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-300 ease-(--ease-out-strong) data-ending-style:h-0 data-starting-style:h-0">
          <p className="mt-3 rounded-base border-2 border-border bg-cream p-4 font-medium text-ink dark:bg-[#35353d] dark:text-cream">
            The second law of thermodynamics: entropy of an isolated system never decreases. It
            rises during irreversible processes and stays constant only for idealised reversible
            ones.
          </p>
        </CollapsibleContent>
      </Collapsible>
      <p className="mt-auto text-sm font-bold">+{CRAM_POINTS} points · host taps “Next” when everyone’s read it</p>
    </div>
  )
}

function PartyCalculator() {
  const [seconds, setSeconds] = useState([14])
  const [streak, setStreak] = useState([3])
  const [double, setDouble] = useState(false)
  const total = 20
  const remainingMs = seconds[0] * 1000
  const base = speedScore(remainingMs, total * 1000)
  const bonus = streakBonus(streak[0])
  const points = partyPoints({ remainingMs, totalMs: total * 1000, streak: streak[0], doublePoints: double })
  const shown = useCountUp(points, 0.5)

  return (
    <div className="flex h-full flex-col gap-5 rounded-[12px] border-2 border-border bg-main p-5 text-ink">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-extrabold">Score calculator</p>
          <p className="text-sm font-medium text-ink/80">The real Party Mode formula. Drag things around.</p>
        </div>
        <div className="self-start rounded-[10px] border-2 border-border bg-ink px-4 py-2 text-main shadow-shadow sm:text-right">
          <span className="block text-4xl leading-none font-extrabold text-main tabular" aria-live="polite">
            {shown.toLocaleString()}
          </span>
          <span className="mt-1 block text-xs font-bold text-cream">points this round</span>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-[10px] border-2 border-border bg-cream p-4 text-ink dark:bg-[#35353d] dark:text-cream">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5 font-bold text-ink dark:text-cream">
            <TimerIcon className="size-4 shrink-0" /> Time left
          </Label>
          <span className="font-extrabold whitespace-nowrap text-ink tabular dark:text-cream">{seconds[0]}s / {total}s</span>
        </div>
        <Slider value={seconds} onValueChange={(v) => setSeconds(Array.isArray(v) ? v : [v])} min={0} max={total} step={1} aria-label="Seconds left" />

        <div className="mt-3 flex items-center justify-between">
          <Label className="font-bold text-ink dark:text-cream">Streak, including this answer</Label>
          <span className="font-extrabold text-ink tabular dark:text-cream">{streak[0]}</span>
        </div>
        <Slider value={streak} onValueChange={(v) => setStreak(Array.isArray(v) ? v : [v])} min={1} max={8} step={1} aria-label="Streak" />

        <div className="mt-3 flex items-center justify-between gap-3">
          <Label htmlFor="double" className="font-bold text-ink dark:text-cream">
            Double Points active
          </Label>
          <Switch id="double" checked={double} onCheckedChange={setDouble} />
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-base border-2 border-border bg-cream p-2 text-ink dark:bg-[#35353d] dark:text-cream">
          <dt className="text-xs font-semibold min-[400px]:text-sm">Speed</dt>
          <dd className="text-lg font-extrabold tabular">{base}</dd>
        </div>
        <div className="rounded-base border-2 border-border bg-cream p-2 text-ink dark:bg-[#35353d] dark:text-cream">
          <dt className="text-xs font-semibold min-[400px]:text-sm">Streak</dt>
          <dd className="text-lg font-extrabold tabular">+{bonus}</dd>
        </div>
        <div className={cn("rounded-base border-2 border-border p-2 transition-colors duration-200", double ? "bg-periwinkle text-ink" : "bg-cream text-ink dark:bg-[#35353d] dark:text-cream")}>
          <dt className="text-xs font-semibold min-[400px]:text-sm">Multiplier</dt>
          <dd className="text-lg font-extrabold tabular">×{double ? 2 : 1}</dd>
        </div>
      </dl>
    </div>
  )
}

const RED = ["Ava", "Jun", "Noor"]
const BLUE = ["Marco", "Priya", "Leo"]

function TeamRelay() {
  const reduce = useReducedMotion()
  const [turn, setTurn] = useState(0)
  const [scores, setScores] = useState({ red: 3420, blue: 3180 })
  const redShown = useCountUp(scores.red)
  const blueShown = useCountUp(scores.blue)
  const share = scores.red / (scores.red + scores.blue)

  function next() {
    setTurn((t) => t + 1)
    setScores((s) => ({
      red: s.red + (turn % 3 === 2 ? 0 : 640 + ((turn * 137) % 300)),
      blue: s.blue + (turn % 2 === 0 ? 720 + ((turn * 91) % 260) : 0),
    }))
  }

  return (
    <div className="flex h-full flex-col gap-5 rounded-[12px] border-2 border-border bg-surface p-5">
      <div className="flex items-center justify-between font-extrabold">
        <span className="tabular">Red {redShown.toLocaleString()}</span>
        <span className="tabular">{blueShown.toLocaleString()} Blue</span>
      </div>
      <div className="relative h-8 overflow-hidden rounded-base border-2 border-border bg-sky">
        <motion.div
          className="absolute inset-0 origin-left bg-tomato"
          initial={false}
          animate={{ scaleX: share }}
          transition={reduce ? { duration: 0 } : SPRING}
        />
        <motion.div
          className="absolute inset-y-0 w-0.5 bg-ink"
          initial={false}
          animate={{ left: `${share * 100}%` }}
          transition={reduce ? { duration: 0 } : SPRING}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[
          { team: "Red", members: RED, color: "bg-tomato text-white", bg: "f9b4b4" },
          { team: "Blue", members: BLUE, color: "bg-sky text-ink", bg: "b9e3ee" },
        ].map(({ team, members, color, bg }) => {
          const active = members[turn % members.length]
          return (
            <div key={team} className={cn("min-w-0 overflow-hidden rounded-[10px] border-2 border-border p-3", color)}>
              <p className="text-sm font-extrabold">{team} team</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {members.map((name) => {
                  const isActive = name === active
                  return (
                    <li
                      key={name}
                      className={cn(
                        "flex min-w-0 items-center gap-2 overflow-hidden rounded-base border-2 border-border px-2.5 py-1.5 transition-[background-color,box-shadow] duration-300 ease-(--ease-out-strong)",
                        isActive
                          ? "bg-main text-ink shadow-brutal-sm"
                          : "bg-cream/85 text-ink/75 dark:bg-[#35353d]/90 dark:text-cream/85",
                      )}
                    >
                      <img src={avatarSrc(name)}
                        style={{ backgroundColor: `#${bg}` }} alt="" className="size-7 shrink-0 rounded-full border-2 border-border" />
                      <span className="min-w-0 flex-1 truncate text-sm font-bold">{name}</span>
                      <span className="shrink-0 text-xs font-bold whitespace-nowrap">{isActive ? "Answering" : "Watching"}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>

      <Button onClick={next} className="mt-auto bg-main font-bold text-ink">
        <RepeatIcon /> Pass the baton
      </Button>
    </div>
  )
}
