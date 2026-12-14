import { useRef, useState } from "react"
import { animate, onScroll } from "animejs"
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react"
import { ArrowRightIcon, FileTextIcon, SwordsIcon, UsersIcon } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { useAuth } from "@/lib/auth"
import { navigate } from "@/lib/router"
import { isValidRoomCode } from "@/lib/scoring"

import { LiveGameCard } from "./LiveGameCard"
import { EASE_OUT } from "./motion-tokens"
import { useAnimeScope } from "./scroll/useAnimeScope"
import { Magnetic } from "./pointer/Magnetic"

const LINES = [
  { words: ["Study", "notes", "in."], offset: 0 },
  { words: ["Quiz", "battle", "out."], highlightFrom: 1, offset: 3 },
]

export function Hero() {
  const { status } = useAuth()
  const reduce = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sectionRef = useRef(null)
  // The product card leans toward the pointer, a few degrees at most.
  const tiltX = useSpring(useTransform(my, (v) => v * -3), { stiffness: 140, damping: 22 })
  const tiltY = useSpring(useTransform(mx, (v) => v * 4), { stiffness: 140, damping: 22 })

  // Scroll-out parallax: copy drifts slower than the page, the game card
  // swings away faster, so the hero peels off in layers.
  useAnimeScope(sectionRef, (self) => {
    if (self.matches.reduce) return
    const section = sectionRef.current
    const observer = () =>
      onScroll({ target: section, enter: "top top", leave: "top bottom", sync: true })
    const a = animate(section.querySelector("[data-hero-copy]"), {
      y: [0, 60],
      opacity: [1, 0.4],
      ease: "linear",
      autoplay: observer(),
    })
    const b = animate(section.querySelector("[data-hero-card]"), {
      y: [0, -40],
      scale: [1, 0.98],
      ease: "linear",
      autoplay: observer(),
    })
    return () => {
      a.revert()
      b.revert()
    }
  })

  function onPointerMove(e) {
    if (reduce || e.pointerType !== "mouse") return
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }

  const word = (w, i, delay) => (
    <span key={w} className="inline-block overflow-hidden pb-[0.1em] align-bottom">
      <motion.span
        className="inline-block"
        initial={reduce ? { opacity: 0 } : { y: "110%" }}
        animate={reduce ? { opacity: 1 } : { y: "0%" }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: delay + i * 0.06 }}
      >
        {w}
      </motion.span>
    </span>
  )

  return (
    <section
      ref={sectionRef}
      id="top"
      onPointerMove={onPointerMove}
      className="relative overflow-hidden px-4 pt-28 pb-20 sm:px-6 sm:pt-36 lg:pb-28"
    >
      <div className="relative mx-auto flex max-w-6xl flex-col items-center text-center">
        <div data-hero-copy className="flex w-full flex-col items-center">
          <h1 className="text-[clamp(2.6rem,10.5vw,4.75rem)] leading-[0.98] font-bold tracking-[-0.035em] lg:text-[5.25rem]">
            {LINES.map((line, li) => {
              const plain = line.words.slice(0, line.highlightFrom ?? line.words.length)
              const marked = line.highlightFrom == null ? [] : line.words.slice(line.highlightFrom)
              return (
                <span key={li} className="block">
                  {plain.map((w, wi) => (
                    <span key={w}>
                      {word(w, line.offset + wi, 0.2)}
                      {wi < plain.length - 1 || marked.length ? " " : null}
                    </span>
                  ))}
                  {marked.length > 0 && (
                    // The one authored accent: a volt block that wipes in behind the payoff.
                    <span className="relative inline-block px-[0.14em] text-main-foreground">
                      <motion.span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-[0.08em] bottom-[0.02em] -z-10 origin-left rounded-[0.12em] border-[0.045em] border-border bg-main shadow-[0.06em_0.06em_0_0_var(--border)]"
                        initial={reduce ? false : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.75, ease: EASE_OUT, delay: 0.75 }}
                      />
                      {marked.map((w, wi) => (
                        <span key={w}>
                          {word(w, line.offset + plain.length + wi, 0.2)}
                          {wi < marked.length - 1 ? " " : null}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              )
            })}
          </h1>

          <motion.p
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.8 }}
            className="mt-7 max-w-[36rem] text-[1.0625rem] leading-relaxed text-muted sm:text-lg"
          >
            Upload a PDF, Word doc or text file. CramRumble’s AI writes the questions, you share a
            room code, and your study group races to answer, live.
          </motion.p>

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.95 }}
            className="mt-9 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row sm:items-start"
          >
            <Magnetic className="w-full max-w-sm sm:w-auto">
              <Button
                size="lg"
                className="h-12 w-full px-6 text-[0.95rem] font-bold sm:w-auto"
                onClick={() => navigate(status === "authed" ? "/dashboard" : "/register")}
              >
                Turn my notes into a quiz
                <ArrowRightIcon className="size-[18px]!" />
              </Button>
            </Magnetic>
            <JoinRoom />
          </motion.div>

          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.15 }}
            className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted [&_svg]:text-foreground/60"
          >
            <li className="flex items-center gap-1.5">
              <FileTextIcon className="size-4" /> PDF, DOCX or TXT, up to 5,000 words
            </li>
            <li className="flex items-center gap-1.5">
              <SwordsIcon className="size-4" /> 3 game modes
            </li>
            <li className="flex items-center gap-1.5">
              <UsersIcon className="size-4" /> Up to 20 players a room
            </li>
          </motion.ul>
        </div>

        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 48, scale: 0.97, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 1.1, ease: EASE_OUT, delay: 0.55 }}
          className="relative mt-14 w-full max-w-5xl text-left sm:mt-16"
        >
          <div data-hero-card>
            <motion.div style={{ rotateX: tiltX, rotateY: tiltY, transformPerspective: 1800 }}>
              <LiveGameCard />
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function JoinRoom() {
  const [code, setCode] = useState("")
  const [error, setError] = useState(null)

  function submit(e) {
    e.preventDefault()
    if (!isValidRoomCode(code)) {
      setError("Room codes are 6 characters, like QZ7K4M.")
      return
    }
    setError(null)
    toast.add({
      title: `Room ${code} found? Almost.`,
      description: "The lobby screen is next on the build list.",
      type: "info",
    })
  }

  return (
    <form onSubmit={submit} className="flex w-full max-w-sm flex-col items-center gap-2 sm:w-auto sm:max-w-none sm:items-start" noValidate>
      <div className="flex w-full items-stretch gap-3 sm:w-auto">
        <div className="min-w-0 flex-1 sm:flex-none">
          <InputOTP
            id="room-code"
            maxLength={6}
            value={code}
            onChange={(v) => {
              setCode(v.toUpperCase())
              setError(null)
            }}
            pattern="^[A-HJ-NP-Za-hj-np-z2-9]+$"
            inputMode="text"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "room-code-error" : "room-code-hint"}
            containerClassName="w-full"
          >
            <InputOTPGroup className="w-full rounded-base shadow-shadow">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot
                  key={i}
                  index={i}
                  className="h-12 w-auto min-w-0 flex-1 border-y-2 border-r-2 bg-surface text-base first:border-l-2 sm:w-11 sm:flex-none"
                />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>
        <Button type="submit" variant="neutral" className="h-12 shrink-0 px-5 text-sm">
          Join
          <ArrowRightIcon />
        </Button>
      </div>
      <Label id="room-code-hint" htmlFor="room-code" className="text-[11px] leading-snug">
        Got a room code? <span className="text-muted">No account needed.</span>
      </Label>
      {error && (
        <p id="room-code-error" role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  )
}
