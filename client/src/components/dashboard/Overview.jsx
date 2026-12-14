import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import {
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClipboardPasteIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
  UploadIcon,
} from "@/components/icons"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { formatNumber, MODES, ordinal, timeAgo } from "./format"

/* ---------- Recent matches strip ---------- */

function MatchChip({ r }) {
  const mode = MODES[r.mode]
  const won = r.mySummary.rank === 1
  return (
    // Whole chips per view (1, 2, 3 or 4 by the strip's own width): nothing is ever cut at the edge.
    <li className="w-full shrink-0 snap-start @min-[34rem]/strip:w-[calc((100%-0.5rem)/2)] @min-[54rem]/strip:w-[calc((100%-1rem)/3)] @min-[74rem]/strip:w-[calc((100%-1.5rem)/4)]">
      <div className="flex h-full items-center gap-3 rounded-xl border-2 border-border bg-secondary-background p-2 pr-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg border-2 border-border", mode.tone)}>
          {won ? <TrophyIcon className="size-[18px]" /> : <mode.icon className="size-[18px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={r.quizTitle}>
            {r.quizTitle}
          </p>
          <p className="truncate text-xs font-semibold text-foreground/65">
            {mode.label} · {timeAgo(r.endedAt)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn("text-sm font-semibold tabular", won && "text-grass")}>{ordinal(r.mySummary.rank)}</p>
          <p className="text-xs font-bold text-foreground/70 tabular">{formatNumber(r.mySummary.score)}</p>
        </div>
      </div>
    </li>
  )
}

export function MatchStrip({ recent }) {
  const scroller = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () =>
      setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 })
    update()
    el.addEventListener("scroll", update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      ro.disconnect()
    }
  }, [recent.length])

  const nudge = (dir) => scroller.current?.scrollBy({ left: dir * (scroller.current.clientWidth + 8), behavior: "smooth" })
  const scrollable = !(edges.start && edges.end)

  return (
    <section
      aria-labelledby="recent-title"
      className="@container/strip flex min-w-0 items-stretch gap-2 rounded-2xl border-2 border-border bg-surface p-2 shadow-shadow"
    >
      <h2 id="recent-title" className="sr-only">Recent matches</h2>

      <div className="relative min-w-0 flex-1">
        <ul
          ref={scroller}
          className="no-scrollbar flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain scroll-smooth"
        >
          {recent.length ? (
            recent.map((r) => <MatchChip key={r._id} r={r} />)
          ) : (
            <li className="flex min-h-14 items-center px-2 text-sm font-semibold text-foreground/70">
              No matches yet. Host a room and your results show up here.
            </li>
          )}
        </ul>
      </div>

      {scrollable && (
        <div className="flex shrink-0 flex-col justify-center gap-1.5">
          <Button variant="neutral" size="icon-xs" aria-label="Scroll matches left" disabled={edges.start} onClick={() => nudge(-1)}>
            <ChevronLeftIcon />
          </Button>
          <Button variant="neutral" size="icon-xs" aria-label="Scroll matches right" disabled={edges.end} onClick={() => nudge(1)}>
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </section>
  )
}

/* ---------- Hero banner ---------- */

function Float({ children, className, delay = 0, distance = 7, duration = 4.2, rotate = 0 }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={{ rotate }}
      animate={reduce ? { rotate } : { y: [0, -distance, 0], rotate: [rotate, rotate + 1.2, rotate] }}
      transition={reduce ? undefined : { duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  )
}

/** Notes page turning into a question card: drawn geometry, not an illustration. */
function BannerArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-56 w-full max-w-[22rem] sm:h-64">
      <Float className="absolute top-3 left-0 w-[46%]" rotate={-7} duration={4.6}>
        <div className="rounded-xl border-2 border-border bg-secondary-background p-3 shadow-shadow">
          <div className="mb-2.5 h-2.5 w-3/4 rounded-full bg-ink" />
          {[92, 78, 88, 64, 82, 54].map((w, i) => (
            <div key={i} className="mb-1.5 h-1.5 rounded-full bg-ink/25" style={{ width: `${w}%` }} />
          ))}
          <div className="mt-2 h-4 w-2/3 rounded-[3px] bg-main/80" />
        </div>
      </Float>

      <Float className="absolute top-[16%] left-[48%] z-10" delay={0.4} distance={4} duration={3.4}>
        <span className="grid size-10 place-items-center rounded-full border-2 border-border bg-main shadow-shadow">
          <SparklesIcon className="size-5" />
        </span>
      </Float>

      <Float className="absolute right-0 bottom-1 w-[60%]" rotate={4} delay={0.8} duration={5}>
        <div className="rounded-xl border-2 border-border bg-surface p-3 shadow-shadow">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full border-2 border-border bg-lime px-2 text-[10px] leading-4 font-semibold">Q3 / 10</span>
            <span className="rounded-full border-2 border-border bg-tomato px-2 text-[10px] leading-4 font-semibold text-white tabular">0:12</span>
          </div>
          <div className="mt-2.5 h-2 w-11/12 rounded-full bg-ink" />
          <div className="mt-1.5 h-2 w-2/3 rounded-full bg-ink" />
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {["bg-secondary-background", "bg-lime", "bg-secondary-background", "bg-secondary-background"].map((t, i) => (
              <div key={i} className={cn("flex h-7 items-center gap-1.5 rounded-md border-2 border-border px-1.5", t)}>
                <span className="text-[10px] font-semibold">{"ABCD"[i]}</span>
                <span className="h-1.5 flex-1 rounded-full bg-ink/30" />
              </div>
            ))}
          </div>
        </div>
      </Float>

    </div>
  )
}

export function HeroBanner({ user, weakest, onAction }) {
  return (
    <section
      aria-labelledby="banner-title"
      className="relative overflow-hidden rounded-2xl border-2 border-border bg-ink text-cream shadow-brutal-lg"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-28 size-72 rounded-full border-2 border-cream/15 bg-main @min-[44rem]/main:-top-24 @min-[44rem]/main:-right-20 @min-[44rem]/main:bottom-auto @min-[44rem]/main:size-96"
      />
      <div className="relative grid items-center gap-4 p-5 sm:p-7 @min-[44rem]/main:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @min-[60rem]/main:p-9">
        <div className="min-w-0">
          <h2 id="banner-title" className="text-[clamp(1.75rem,5.4cqw,3.1rem)] leading-[1.02] font-bold tracking-[-0.03em] text-balance text-cream">
            Turn tonight's notes into a quiz battle.
          </h2>
          <p className="mt-3 max-w-[46ch] text-base text-cream/70 sm:text-lg">
            Upload a PDF, DOCX or TXT, or paste up to 5,000 words. CramRumble writes the questions; you pick the mode.
          </p>
          <div className="mt-6 flex flex-col gap-3 min-[420px]:flex-row min-[420px]:flex-wrap">
            <Button
              size="lg"
              className="h-12 px-6 text-base font-bold shadow-[4px_4px_0_0_var(--color-cream)]! hover:shadow-none!"
              onClick={() => onAction("upload")}
            >
              <UploadIcon className="size-5!" /> Upload notes
            </Button>
            <Button variant="neutral" size="lg" className="h-12 border-cream bg-ink px-6 text-base text-cream shadow-[4px_4px_0_0_var(--color-cream)]! hover:shadow-none!" onClick={() => onAction("paste")}>
              <ClipboardPasteIcon className="size-5!" /> Paste text
            </Button>
          </div>
          {weakest ? (
            <button
              type="button"
              data-no-vfx
              onClick={() => onAction("weak")}
              className="group mt-5 inline-flex max-w-full items-center gap-2 rounded-full border-2 border-border bg-surface py-1 pr-3 pl-1 text-left text-sm font-bold text-foreground transition-transform duration-200 ease-(--ease-out-strong) hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tomato text-white">
                <TargetIcon className="size-3.5" />
              </span>
              <span className="min-w-0 truncate">
                Weakest: {weakest.topic} at <span className="tabular">{weakest.accuracy}%</span>
              </span>
              <ArrowRightIcon className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          ) : (
            <p className="mt-5 text-sm text-cream/55">Signed in as @{user.username}. Your library saves automatically.</p>
          )}
        </div>
        <BannerArt />
      </div>
    </section>
  )
}
