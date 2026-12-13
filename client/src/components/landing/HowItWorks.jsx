import { useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { CopyIcon, SparklesIcon, TimerIcon, UploadIcon } from "@/components/icons"

import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { avatarSrc } from "@/lib/avatars"
import { cn } from "@/lib/utils"

import { SPRING } from "./motion-tokens"
import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"
import { PenConnector } from "./scroll/PenConnector"
import { useStampPanels } from "./scroll/useStampPanels"
import { Sticker } from "./parallax/Sticker"

const DIFFICULTIES = ["easy", "medium", "hard", "mixed"]

export function HowItWorks() {
  const gridRef = useRef(null)
  useStampPanels(gridRef)

  return (
    <section id="how" className="relative px-4 py-24 sm:px-6 lg:py-32">
      <Sticker tone="lime" tilt={7} speed={-0.22} className="top-36 right-[6%] hidden lg:block">
        <TimerIcon className="size-5" aria-hidden="true" /> ~1 min to a live room
      </Sticker>
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <AnimeHeading className="text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            From a 40-page PDF to a full room in about a minute.
          </AnimeHeading>
          <Reveal as="p" delay={0.2} className="mt-5 max-w-xl text-lg font-medium">
            No question-writing, no copy-pasting into flashcards. Drop the notes in, tune the quiz,
            send the code.
          </Reveal>
        </div>

        <div ref={gridRef} className="relative mt-20 grid gap-8 lg:grid-cols-12 lg:gap-5">
          <div data-tilt="5" className="lg:col-span-4">
            <UploadPanel />
          </div>
          <div data-tilt="5" className="lg:col-span-5 lg:mt-10">
            <GeneratePanel />
          </div>
          <div data-tilt="5" className="lg:col-span-3 lg:mt-20">
            <RoomPanel />
          </div>
          <PenConnector containerRef={gridRef} />
        </div>
      </div>
    </section>
  )
}

function PanelTitle({ step, children }) {
  return (
    <h3 className="flex items-center gap-3 text-xl font-extrabold">
      <span className="grid size-8 place-items-center rounded-full border-2 border-border bg-ink text-sm text-main">
        {step}
      </span>
      {children}
    </h3>
  )
}

function UploadPanel() {
  return (
    <div data-stamp data-glare className="flex h-full flex-col gap-5 rounded-[14px] border-2 border-border bg-surface p-5 shadow-brutal-lg">
      <PanelTitle step={1}>Drop your notes</PanelTitle>

      <div className="grid place-items-center gap-2 rounded-[10px] border-2 border-dashed border-border bg-secondary-background px-4 py-7 text-center">
        <span className="grid size-12 place-items-center rounded-full border-2 border-border bg-main">
          <UploadIcon className="size-5" />
        </span>
        <p className="font-bold">lecture-07-genetics.pdf</p>
        <p className="text-sm font-medium">PDF, DOCX or TXT · up to 10 MB</p>
      </div>

      <Progress value={1240} max={5000} className="gap-1.5">
        <ProgressLabel>Words extracted</ProgressLabel>
        <ProgressValue>{() => "1,240 / 5,000"}</ProgressValue>
      </Progress>

      <p className="text-sm font-medium">
        Or paste text straight in. Anything up to 5,000 words becomes quiz material.
      </p>
    </div>
  )
}

function GeneratePanel() {
  const reduce = useReducedMotion()
  const [count, setCount] = useState([10])
  const [difficulty, setDifficulty] = useState(["mixed"])
  const n = count[0]
  const stack = Math.min(5, Math.ceil(n / 6))

  return (
    <div data-stamp data-glare className="flex h-full flex-col gap-5 rounded-[14px] border-2 border-border bg-sky p-5 shadow-brutal-lg">
      <PanelTitle step={2}>Let the AI write it</PanelTitle>

      <div className="flex flex-col gap-3 rounded-[10px] border-2 border-border bg-secondary-background p-4">
        <div className="flex items-center justify-between">
          <Label className="font-bold">Questions</Label>
          <span className="rounded-[4px] border-2 border-border bg-main px-2 text-sm font-extrabold tabular">
            {n}
          </span>
        </div>
        <Slider
          value={count}
          onValueChange={(v) => setCount(Array.isArray(v) ? v : [v])}
          min={5}
          max={30}
          step={1}
          aria-label="Number of questions"
        />

        <Label className="mt-2 font-bold">Difficulty</Label>
        <ToggleGroup
          value={difficulty}
          onValueChange={(v) => v.length && setDifficulty(v)}
          spacing={1}
          className="flex-wrap"
          aria-label="Difficulty"
        >
          {DIFFICULTIES.map((d) => (
            <ToggleGroupItem key={d} value={d} className="px-3 capitalize data-pressed:bg-main">
              {d}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <div className="relative h-36" aria-hidden="true">
        <AnimatePresence initial={false}>
          {Array.from({ length: stack }, (_, i) => (
            <motion.div
              key={i}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20, rotate: 0 }}
              animate={{ opacity: 1, y: -i * 7, rotate: (i % 2 ? 1 : -1) * i * 1.2 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
              transition={SPRING}
              style={{ zIndex: 10 - i }}
              className="absolute inset-x-0 bottom-0 rounded-[10px] border-2 border-border bg-surface p-3"
            >
              {i === 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <Badge className="bg-lime font-bold">Mendelian Genetics</Badge>
                    <span className="text-xs font-bold capitalize">{difficulty[0]}</span>
                  </div>
                  <p className="text-sm leading-snug font-bold">
                    A cross of two heterozygous parents (Aa × Aa) gives what ratio of phenotypes?
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {["3 : 1", "1 : 1", "9 : 3 : 3 : 1", "1 : 2 : 1"].map((o, j) => (
                      <span
                        key={o}
                        className={cn(
                          "truncate rounded-[4px] border-2 border-border px-1.5 py-1 text-center text-[11px] font-bold",
                          j === 0 ? "bg-grass" : "bg-secondary-background",
                        )}
                      >
                        {o}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="h-[5.5rem]" />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <p className="flex items-start gap-2 text-sm font-semibold">
        <SparklesIcon className="mt-0.5 size-4 shrink-0" />
        Every question gets four options, a topic tag and an explanation for the reveal. Edit any of
        them before you play.
      </p>
    </div>
  )
}

function RoomPanel() {
  function copy() {
    navigator.clipboard?.writeText("QZ7K4M").catch(() => {})
    toast.add({ title: "Code copied", description: "QZ7K4M is on your clipboard.", type: "success" })
  }

  return (
    <div data-stamp data-glare className="flex h-full flex-col gap-5 rounded-[14px] border-2 border-border bg-tomato p-5 shadow-brutal-lg">
      <PanelTitle step={3}>Send the code</PanelTitle>

      <div className="rounded-[10px] border-2 border-border bg-surface p-4 text-center">
        <p className="text-xs font-bold tracking-wide uppercase">Room code</p>
        <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.12em] tabular">QZ7K4M</p>
        <Button variant="neutral" size="sm" className="mt-3 w-full font-bold" onClick={copy}>
          <CopyIcon /> Copy code
        </Button>
      </div>

      <div className="flex items-center gap-3 rounded-[10px] border-2 border-border bg-surface p-3">
        <AvatarGroup>
          {["Ava", "Marco", "Priya"].map((n, i) => (
            <Avatar key={n} size="sm">
              <AvatarImage src={avatarSrc(n)}
                style={{ backgroundColor: `#${["dcf55c", "7ccbe0", "ffde21"][i]}` }} alt={n} />
              <AvatarFallback>{n[0]}</AvatarFallback>
            </Avatar>
          ))}
          <AvatarGroupCount className="size-8 text-xs font-bold">+5</AvatarGroupCount>
        </AvatarGroup>
        <span className="text-sm font-bold leading-tight">8 in the lobby</span>
      </div>

      <p className="text-sm font-semibold">
        Friends join from any browser with just a display name.
      </p>
    </div>
  )
}
