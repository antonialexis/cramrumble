import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { animate, splitText, stagger } from "animejs"
import { CheckIcon } from "@/components/icons"

import { SPRING } from "@/components/landing/motion-tokens"
import { prefersReducedMotion } from "@/components/landing/parallax/scrollEngine"
import { hasFinePointer, subscribePointer } from "@/components/landing/pointer/pointerEngine"
import { avatarSrc } from "@/lib/avatars"
import { cn } from "@/lib/utils"

const COPY = {
  login: {
    title: "Welcome back.",
    line: "Your quizzes, rooms and weak-topics list are right where you left them.",
  },
  register: {
    title: "Join the rumble.",
    line: "An account lets you upload notes, host rooms and keep every score.",
    perks: [
      "Turn a PDF, DOCX or TXT into a quiz",
      "Host Cram, Party or Team Battle rooms",
      "See your weak topics after every match",
    ],
  },
}

/** Title whose letters rise into place from a soft blur each time it mounts (keyed by mode). */
function ScatterTitle({ text, className }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const split = splitText(el, { chars: true })
    const anim = animate(split.chars, {
      y: { from: "0.45em" },
      opacity: { from: 0 },
      filter: { from: "blur(10px)", to: "blur(0px)" },
      duration: 850,
      ease: "out(4)",
      delay: stagger(24),
    })
    return () => {
      anim.revert()
      split.revert()
    }
  }, [])

  return (
    <h2 ref={ref} className={className}>
      {text}
    </h2>
  )
}

const BOARD = [
  { name: "Priya", bg: "f6e7a8", score: 2310 },
  { name: "Leo", bg: "d6e6f2", score: 2140 },
  { name: "Noor", bg: "e4eebf", score: 1980 },
  { name: "Jun", bg: "f1d3d1", score: 1720 },
]

/** A tiny live leaderboard: points land, rows overtake each other. */
function LiveBoard() {
  const [rows, setRows] = useState(BOARD)
  const [gain, setGain] = useState(null)
  const rowsRef = useRef(BOARD)

  useEffect(() => {
    if (prefersReducedMotion()) return
    let n = 0
    const id = setInterval(() => {
      if (document.hidden) return
      n += 1
      // Every third tick the last-placed player scores, so the order keeps changing.
      const prev = rowsRef.current
      const pick = prev[n % 3 === 0 ? prev.length - 1 : Math.floor(Math.random() * prev.length)]
      const pts = 80 + Math.round(Math.random() * 9) * 20
      const next = prev
        .map((r) => (r.name === pick.name ? { ...r, score: r.score + pts } : r))
        .sort((a, b) => b.score - a.score)
      rowsRef.current = next
      setRows(next)
      setGain({ name: pick.name, pts, key: n })
    }, 1900)
    return () => clearInterval(id)
  }, [])

  return (
    <div
      data-tilt="6"
      data-glare
      className="rounded-2xl border-2 border-cream bg-surface p-3 text-foreground shadow-[6px_6px_0_0_var(--main)] sm:p-4"
    >
      <div className="flex items-center justify-between gap-2 px-1 text-xs font-semibold">
        <span className="inline-flex items-center gap-1.5">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-tomato opacity-75 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-tomato" />
          </span>
          Room KX7Q2P · live
        </span>
        <span className="rounded-full border-2 border-border bg-lime px-2 py-0.5">Party</span>
      </div>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((r, i) => (
          <motion.li
            key={r.name}
            layout
            transition={SPRING}
            className={cn(
              "relative flex items-center gap-2.5 rounded-lg border-2 border-border px-2.5 py-1.5",
              i === 0 ? "bg-main" : "bg-secondary-background",
            )}
          >
            <span className="w-4 text-sm font-semibold tabular">{i + 1}</span>
            <img
              src={avatarSrc(r.name)}
              alt=""
              style={{ backgroundColor: `#${r.bg}` }}
              className="size-7 rounded-full border-2 border-border"
            />
            <span className="text-sm font-medium">{r.name}</span>
            <span className="ml-auto text-sm font-semibold tabular">{r.score.toLocaleString("en-US")}</span>
            <AnimatePresence>
              {gain?.name === r.name && (
                <motion.span
                  key={gain.key}
                  initial={{ opacity: 0, y: 6, scale: 0.6 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [6, -14, -18, -26], scale: 1 }}
                  transition={{ duration: 1.3, ease: "easeOut" }}
                  className="pointer-events-none absolute -top-2 right-16 rounded-full border-2 border-border bg-grass px-1.5 text-[11px] font-bold"
                >
                  +{gain.pts}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.li>
        ))}
      </ol>
    </div>
  )
}

/**
 * Ink-black brand panel beside the form: scatter-in title, live leaderboard
 * and stickers that drift with the cursor. Collapses to a short banner on phones.
 */
export function AuthShowcase({ mode }) {
  const ref = useRef(null)
  const copy = COPY[mode]

  useEffect(() => {
    const root = ref.current
    if (!root || prefersReducedMotion() || !hasFinePointer()) return
    const layers = [...root.querySelectorAll("[data-depth]")].map((el) => ({ el, d: Number(el.dataset.depth) }))
    return subscribePointer((s) => {
      for (const { el, d } of layers)
        el.style.transform = `translate3d(${(s.nx * 26 * d).toFixed(2)}px, ${(s.ny * 20 * d).toFixed(2)}px, 0)`
      return false
    })
  }, [])

  return (
    <aside
      ref={ref}
      aria-label="About CramRumble"
      className="relative isolate flex flex-col overflow-hidden rounded-2xl bg-ink p-6 text-cream shadow-brutal-lg sm:p-8 lg:min-h-[38rem] lg:p-10 lg:shadow-brutal-xl"
    >
      {/* One flat volt disc with a hard edge, tucked behind the opaque board so it never sits under copy */}
      <div
        aria-hidden="true"
        data-depth="-0.6"
        className="absolute -right-28 -bottom-36 -z-10 hidden size-[24rem] rounded-full border-2 border-cream/20 bg-main lg:block"
      />

      <div className="lg:mt-6">
        <ScatterTitle
          key={mode}
          text={copy.title}
          className="text-[clamp(2.1rem,9vw,3rem)] leading-[0.98] font-semibold tracking-[-0.035em] text-cream lg:text-[clamp(3rem,4.6vw,4.25rem)]"
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.25, duration: 0.45 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
          >
            <p className="mt-3 max-w-md text-sm leading-relaxed text-cream/70 sm:mt-5 sm:text-base">{copy.line}</p>
            {copy.perks && (
              <ul className="mt-5 hidden flex-col gap-2.5 sm:flex">
                {copy.perks.map((p, i) => (
                  <motion.li
                    key={p}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.35 + i * 0.08, duration: 0.4 }}
                    className="flex items-center gap-2.5 text-sm text-cream/90"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-cream bg-main text-ink">
                      <CheckIcon className="size-3" strokeWidth={3} />
                    </span>
                    {p}
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative mt-auto hidden pt-10 lg:block">
        <div data-depth="0.45" className="max-w-sm will-change-transform">
          <LiveBoard />
        </div>
      </div>

    </aside>
  )
}
