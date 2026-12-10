import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { animate, splitText, stagger } from "animejs"
import { CheckIcon } from "lucide-react"

import { SPRING } from "@/components/landing/motion-tokens"
import { prefersReducedMotion } from "@/components/landing/parallax/scrollEngine"
import { hasFinePointer, subscribePointer } from "@/components/landing/pointer/pointerEngine"
import { avatarSrc } from "@/lib/avatars"
import { cn } from "@/lib/utils"

const COPY = {
  login: {
    kicker: "Log in",
    title: "Welcome back.",
    line: "Your quizzes, rooms and weak-topics list are right where you left them.",
  },
  register: {
    kicker: "New account",
    title: "Join the rumble.",
    line: "An account lets you upload notes, host rooms and keep every score.",
    perks: [
      "Turn a PDF, DOCX or TXT into a quiz",
      "Host Cram, Party or Team Battle rooms",
      "See your weak topics after every match",
    ],
  },
}

const CHIPS = [
  { text: "Streak ×3", cls: "bg-main text-ink", pos: "top-[16%] right-[7%]", depth: 1.2, tilt: 6 },
  { text: "+120", cls: "bg-grass text-ink", pos: "top-[44%] right-[3%]", depth: 0.7, tilt: -8 },
  { text: "50 / 50", cls: "bg-sky text-ink", pos: "bottom-[8%] right-[5%]", depth: 1.6, tilt: -4, wide: true },
]

/** Title whose letters fly in from a scatter each time it mounts (keyed by mode). */
function ScatterTitle({ text, className }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const split = splitText(el, { chars: true })
    const n = split.chars.length
    const seed = Array.from({ length: n }, (_, i) => Math.sin(i * 12.9898 + n) * 43758.5453)
    const rnd = seed.map((v) => v - Math.floor(v))
    const anim = animate(split.chars, {
      x: { from: (_, i) => (rnd[i] - 0.5) * 220 },
      y: { from: (_, i) => (rnd[(i + 3) % n] - 0.5) * 160 },
      rotate: { from: (_, i) => (rnd[(i + 5) % n] - 0.5) * 90 },
      scale: { from: 0.4 },
      opacity: { from: 0 },
      duration: 900,
      ease: "out(4)",
      delay: stagger(22, { from: "center" }),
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
  { name: "Priya", bg: "ffde21", score: 2310 },
  { name: "Leo", bg: "7ccbe0", score: 2140 },
  { name: "Noor", bg: "dcf55c", score: 1980 },
  { name: "Jun", bg: "f25454", score: 1720 },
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
      className="rounded-[14px] border-2 border-border bg-cream p-3 text-ink shadow-[6px_6px_0_0_#ffde21] sm:p-4"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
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
              "relative flex items-center gap-2.5 rounded-base border-2 border-border px-2.5 py-1.5",
              i === 0 ? "bg-main" : "bg-secondary-background",
            )}
          >
            <span className="w-4 text-sm font-extrabold tabular">{i + 1}</span>
            <img
              src={avatarSrc(r.name)}
              alt=""
              style={{ backgroundColor: `#${r.bg}` }}
              className="size-7 rounded-full border-2 border-border"
            />
            <span className="text-sm font-bold">{r.name}</span>
            <span className="ml-auto text-sm font-extrabold tabular">{r.score.toLocaleString("en-US")}</span>
            <AnimatePresence>
              {gain?.name === r.name && (
                <motion.span
                  key={gain.key}
                  initial={{ opacity: 0, y: 6, scale: 0.6 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [6, -14, -18, -26], scale: 1 }}
                  transition={{ duration: 1.3, ease: "easeOut" }}
                  className="pointer-events-none absolute -top-2 right-16 rounded-full border-2 border-border bg-grass px-1.5 text-[11px] font-extrabold"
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
      className="relative isolate flex flex-col overflow-hidden rounded-[22px] border-2 border-border bg-ink p-5 text-cream shadow-brutal-lg sm:p-8 lg:min-h-[38rem] lg:p-10 lg:shadow-brutal-xl"
    >
      {/* Dot field + vignette, drifting slightly against the cursor */}
      <div
        aria-hidden="true"
        data-depth="-0.5"
        className="absolute -inset-10 -z-10 [background-image:radial-gradient(rgb(255_222_33/0.22)_1.2px,transparent_1.4px)] [background-size:22px_22px]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,transparent_30%,#111_80%)]"
      />

      <div className="flex items-center justify-between gap-3 text-xs font-bold tracking-wide uppercase">
        <span className="text-main">CramRumble</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={mode}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="text-cream/60"
          >
            {copy.kicker}
          </motion.span>
        </AnimatePresence>
      </div>

      <div className="mt-4 sm:mt-8 lg:mt-14">
        <ScatterTitle
          key={mode}
          text={copy.title}
          className="text-[clamp(2.15rem,10vw,3.25rem)] leading-[0.95] font-black tracking-[-0.04em] text-main [text-shadow:0.05em_0.05em_0_#f25454] lg:text-[clamp(3.25rem,5.4vw,5.25rem)]"
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.25, duration: 0.45 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.18 } }}
          >
            <p className="mt-3 max-w-md text-sm leading-relaxed text-cream/80 sm:mt-5 sm:text-base">{copy.line}</p>
            {copy.perks && (
              <ul className="mt-5 hidden flex-col gap-2.5 sm:flex">
                {copy.perks.map((p, i) => (
                  <motion.li
                    key={p}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.35 + i * 0.08, duration: 0.4 }}
                    className="flex items-center gap-2.5 text-sm font-semibold"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-cream bg-grass text-ink">
                      <CheckIcon className="size-3" strokeWidth={3.5} />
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

      {CHIPS.map((c) => (
        <div
          key={c.text}
          aria-hidden="true"
          data-depth={c.depth}
          className={cn("absolute hidden will-change-transform", c.wide ? "xl:block" : "lg:block", c.pos)}
        >
          <span
            style={{ "--r": `${c.tilt}deg` }}
            className={cn(
              "float-med inline-block rounded-full border-2 border-cream px-3 py-1 text-sm font-extrabold shadow-[3px_3px_0_0_#fff4e6]",
              c.cls,
            )}
          >
            {c.text}
          </span>
        </div>
      ))}
    </aside>
  )
}
