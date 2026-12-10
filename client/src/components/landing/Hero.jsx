import { useRef, useState } from "react"
import { animate, onScroll } from "animejs"
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react"
import { ArrowRightIcon, FileTextIcon, SwordsIcon, UsersIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/toast"
import { useAuth } from "@/lib/auth"
import { comingSoon } from "@/lib/notify"
import { navigate } from "@/lib/router"
import { isValidRoomCode } from "@/lib/scoring"

import { LiveGameCard } from "./LiveGameCard"
import { EASE_OUT, SPRING_PLAYFUL } from "./motion-tokens"
import { DotGrid, GridPatch, PenNode, PlusMark, SelectionSquare, Triangle } from "./Shapes"
import { useAnimeScope } from "./scroll/useAnimeScope"
import { Magnetic } from "./pointer/Magnetic"
import { Parallax } from "./parallax/Parallax"

const LINES = [
  { words: ["Study", "notes", "in."], offset: 0 },
  { words: ["Quiz", "battle", "out."], highlight: [0, 1], offset: 3 },
]

function ParallaxLayer({ mx, my, depth, scroll = 0, className, children }) {
  const x = useSpring(useTransform(mx, (v) => v * depth), { stiffness: 120, damping: 20 })
  const y = useSpring(useTransform(my, (v) => v * depth), { stiffness: 120, damping: 20 })
  return (
    <motion.div aria-hidden="true" style={{ x, y }} className={className}>
      <Parallax speed={scroll} rotate={scroll * 0.03}>
        {children}
      </Parallax>
    </motion.div>
  )
}

export function Hero() {
  const { status } = useAuth()
  const reduce = useReducedMotion()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sectionRef = useRef(null)

  // Scroll-out parallax: copy drifts slower than the page, the game card
  // swings away faster, so the hero peels off in layers.
  useAnimeScope(sectionRef, (self) => {
    if (self.matches.reduce) return
    const section = sectionRef.current
    const observer = () =>
      onScroll({ target: section, enter: "top top", leave: "top bottom", sync: true })
    const a = animate(section.querySelector("[data-hero-copy]"), {
      y: [0, 90],
      opacity: [1, 0.25],
      ease: "linear",
      autoplay: observer(),
    })
    const b = animate(section.querySelector("[data-hero-card]"), {
      y: [0, -140],
      rotate: [0, -6],
      scale: [1, 0.94],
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

  return (
    <section
      ref={sectionRef}
      id="top"
      onPointerMove={onPointerMove}
      className="relative overflow-hidden px-4 pt-28 pb-20 sm:px-6 sm:pt-36 lg:pb-28"
    >
      {/* Canvas pieces */}
      <ParallaxLayer mx={mx} my={my} depth={-28} scroll={-0.45} className="pointer-events-none absolute top-24 left-[3%] hidden w-28 md:block">
        <GridPatch className="float-slow w-full [--r:-4deg]" />
      </ParallaxLayer>
      <ParallaxLayer mx={mx} my={my} depth={36} scroll={0.35} className="pointer-events-none absolute top-[58%] left-[1.5%] hidden w-20 xl:block">
        <SelectionSquare className="float-med w-full [--r:8deg]" color="#7ccbe0" />
      </ParallaxLayer>
      <ParallaxLayer mx={mx} my={my} depth={-20} scroll={-0.6} className="pointer-events-none absolute right-[3%] bottom-10 hidden w-24 lg:block">
        <Triangle className="float-slow w-full [--r:-10deg]" fill="#fff4e6" />
      </ParallaxLayer>
      <ParallaxLayer mx={mx} my={my} depth={24} scroll={0.5} className="pointer-events-none absolute top-28 right-[6%] hidden w-10 lg:block">
        <PlusMark className="w-full" color="#f25454" />
      </ParallaxLayer>
      <ParallaxLayer mx={mx} my={my} depth={14} scroll={0.25} className="pointer-events-none absolute bottom-16 left-[40%] hidden w-20 lg:block">
        <DotGrid className="w-full opacity-70" cols={6} rows={3} />
      </ParallaxLayer>

      <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 *:min-w-0 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <div className="relative" data-hero-copy>
          <h1 className="text-[2.9rem] leading-[0.98] font-extrabold tracking-[-0.035em] sm:text-7xl lg:text-[5.4rem]">
            {LINES.map((line, li) => (
              <span key={li} className="block">
                {line.words.map((w, wi) => {
                  const i = line.offset + wi
                  const hl = line.highlight?.includes(wi)
                  return (
                    <span key={wi} className="inline-block overflow-hidden pb-[0.12em] align-bottom">
                      <motion.span
                        className={
                          hl
                            ? "relative mr-[0.22em] inline-block px-[0.12em] before:absolute before:inset-x-0 before:top-[0.1em] before:bottom-[0.04em] before:-z-10 before:-rotate-1 before:rounded-[6px] before:border-[3px] before:border-border before:bg-lime"
                            : "mr-[0.22em] inline-block"
                        }
                        initial={reduce ? { opacity: 0 } : { y: "110%" }}
                        animate={reduce ? { opacity: 1 } : { y: "0%" }}
                        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.25 + i * 0.07 }}
                      >
                        {w}
                      </motion.span>
                    </span>
                  )
                })}
              </span>
            ))}
          </h1>

          <motion.p
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.85 }}
            className="mt-6 max-w-[34rem] text-lg leading-relaxed font-medium sm:text-xl"
          >
            Upload a PDF, Word doc or text file. CramRumble’s AI writes the questions, you share a
            room code, and your study group races to answer, live.
          </motion.p>

          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 1 }}
            className="mt-8 flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center gap-3">
              <Magnetic>
                <Button
                  size="lg"
                  className="h-14 px-7 text-base font-bold"
                  onClick={() =>
                    status === "authed"
                      ? comingSoon("Upload your notes", "Note upload is the next screen we build.")
                      : navigate("/register")
                  }
                >
                  Turn my notes into a quiz
                  <ArrowRightIcon className="size-5!" />
                </Button>
              </Magnetic>
            </div>

            <JoinRoom />
          </motion.div>

          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 1.2 }}
            className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold"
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
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 80, rotate: 7, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, rotate: 1.5, scale: 1 }}
          transition={{ ...SPRING_PLAYFUL, delay: 0.55 }}
          className="relative mx-auto w-full max-w-[34rem] lg:mr-0"
        >
          <ParallaxLayer mx={mx} my={my} depth={-10} scroll={-0.2} className="pointer-events-none absolute -top-14 -left-10 hidden w-40 sm:block">
            <PenNode className="w-full" />
          </ParallaxLayer>
          <div data-hero-card>
            <LiveGameCard />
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
    <form
      onSubmit={submit}
      className="flex w-fit max-w-full flex-col gap-2 rounded-[12px] border-2 border-border bg-cream p-3 shadow-shadow sm:flex-row sm:items-center sm:gap-3"
      noValidate
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="room-code" className="text-sm font-bold">
          Got a room code? <span className="font-medium">No account needed.</span>
        </Label>
        <div className="flex items-center gap-2">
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
            aria-describedby={error ? "room-code-error" : undefined}
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot key={i} index={i} className="size-8 text-sm font-extrabold min-[420px]:size-10 min-[420px]:text-base sm:size-11" />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <Button type="submit" variant="neutral" className="h-8 bg-sky px-3 font-bold min-[420px]:h-10 min-[420px]:px-4 sm:h-11">
            Join
          </Button>
        </div>
        {error && (
          <p id="room-code-error" role="alert" className="text-sm font-semibold text-[#b3261e]">
            {error}
          </p>
        )}
      </div>
    </form>
  )
}
