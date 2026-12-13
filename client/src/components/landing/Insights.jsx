import { useRef } from "react"
import { motion, useReducedMotion } from "motion/react"
import { animate, onScroll } from "animejs"
import { TargetIcon } from "@/components/icons"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import { EASE_OUT } from "./motion-tokens"
import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"
import { useAnimeScope } from "./scroll/useAnimeScope"

const THRESHOLD = 70

// Illustrative sample shaped like GET /api/results/weak-topics.
const TOPICS = [
  { topic: "Cell Mitosis", correct: 2, total: 5 },
  { topic: "Krebs Cycle", correct: 5, total: 8 },
  { topic: "DNA Replication", correct: 6, total: 8 },
  { topic: "Photosynthesis", correct: 9, total: 10 },
].map((t) => ({ ...t, accuracy: Math.round((t.correct / t.total) * 1000) / 10 }))

// Illustrative sample shaped like GET /api/results.
const MATCHES = [
  { quizTitle: "Bio 101 · Week 7", mode: "party", rank: 1, playerCount: 6, accuracy: 80.0 },
  { quizTitle: "Bio 101 · Week 6", mode: "team_battle", rank: 2, playerCount: 8, accuracy: 70.0 },
  { quizTitle: "Cell structure", mode: "cram", rank: 1, playerCount: 1, accuracy: 60.0 },
]

const MODE_LABEL = { party: "Party", team_battle: "Team Battle", cram: "Cram" }
const MODE_COLOR = { party: "bg-main", team_battle: "bg-tomato", cram: "bg-lime" }

export function Insights() {
  const reduce = useReducedMotion()
  const ref = useRef(null)

  // Curtain: the dark panel opens from an inset card to full bleed as it scrolls in.
  useAnimeScope(ref, (self) => {
    if (self.matches.reduce) return
    const anim = animate(ref.current, {
      clipPath: ["inset(7% 4% 0% 4% round 36px)", "inset(0% 0% 0% 0% round 0px)"],
      ease: "out(2)",
      autoplay: onScroll({ target: ref.current, enter: "bottom top", leave: "top+=15% top", sync: true }),
    })
    return () => anim.revert()
  })

  return (
    <section ref={ref} id="insights" className="relative border-y-2 border-border bg-ink px-4 py-24 text-cream sm:px-6 lg:py-32">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
        <div className="min-w-0">
          <AnimeHeading className="text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            Losing tells you what to <span className="text-main">re-cram.</span>
          </AnimeHeading>
          <Reveal as="p" delay={0.2} className="mt-5 max-w-md text-lg font-medium text-cream/85">
            Every question carries a topic tag. After each game, anything you got right less than{" "}
            {THRESHOLD}% of the time lands on your weak-topics list, across every match you’ve played.
          </Reveal>
        </div>

        <Reveal variant="tilt" className="min-w-0 rounded-[16px] border-2 border-cream bg-surface p-5 text-foreground shadow-[10px_10px_0_0_var(--color-main)] sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-xl font-extrabold">
              <TargetIcon className="size-5" /> Your weak topics
            </h3>
            <Badge variant="neutral" className="font-semibold">
              Sample report
            </Badge>
          </div>

          <ul className="mt-5 flex flex-col gap-4">
            {TOPICS.map((t, i) => {
              const weak = t.accuracy < THRESHOLD
              return (
                <li key={t.topic}>
                  <div className="mb-1.5 flex items-center justify-between text-sm font-bold">
                    <span className="flex items-center gap-2">
                      {t.topic}
                      {weak && <Badge className="bg-tomato px-1.5 py-0 text-[11px] font-bold text-white">Weak</Badge>}
                    </span>
                    <span className="tabular">
                      {t.correct}/{t.total} · {t.accuracy}%
                    </span>
                  </div>
                  <div className="relative h-4 overflow-hidden rounded-base border-2 border-border bg-secondary-background">
                    <motion.div
                      className={cn("h-full origin-left border-r-2 border-border", weak ? "bg-tomato" : "bg-grass")}
                      initial={reduce ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: t.accuracy / 100 }}
                      viewport={{ once: true }}
                      transition={{ duration: 1, ease: EASE_OUT, delay: 0.15 + i * 0.09 }}
                      style={reduce ? { transform: `scaleX(${t.accuracy / 100})` } : undefined}
                    />
                    <span
                      className="absolute inset-y-0 w-0.5 bg-ink"
                      style={{ left: `${THRESHOLD}%` }}
                      aria-hidden="true"
                    />
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs font-semibold">Black line marks the {THRESHOLD}% threshold.</p>

          <div className="mt-6 overflow-x-auto rounded-base border-2 border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-main">
                  <TableHead className="px-2.5 sm:px-4 font-extrabold text-foreground">Quiz</TableHead>
                  <TableHead className="px-2.5 sm:px-4 hidden font-extrabold text-foreground sm:table-cell">Mode</TableHead>
                  <TableHead className="px-2.5 sm:px-4 text-right font-extrabold text-foreground">Rank</TableHead>
                  <TableHead className="px-2.5 sm:px-4 text-right font-extrabold text-foreground">Accuracy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MATCHES.map((m) => (
                  <TableRow key={m.quizTitle} className="bg-secondary-background">
                    <TableCell className="px-2.5 sm:px-4 font-semibold whitespace-normal">{m.quizTitle}</TableCell>
                    <TableCell className="px-2.5 sm:px-4 hidden sm:table-cell">
                      <Badge className={cn("font-bold", MODE_COLOR[m.mode])}>{MODE_LABEL[m.mode]}</Badge>
                    </TableCell>
                    <TableCell className="px-2.5 sm:px-4 text-right font-bold tabular">
                      {m.rank} / {m.playerCount}
                    </TableCell>
                    <TableCell className="px-2.5 sm:px-4 text-right font-bold tabular">{m.accuracy.toFixed(1)}%</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
