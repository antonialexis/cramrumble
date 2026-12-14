import { motion, useReducedMotion, useScroll, useTransform } from "motion/react"
import { useRef, useState } from "react"
import { ArrowRightIcon } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { navigate } from "@/lib/router"

import { Reveal } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"
import { ThreeTiles } from "./three/ThreeTiles"
import { Magnetic } from "./pointer/Magnetic"
import { HalfCircle, PlusMark, SelectionSquare, Triangle } from "./Shapes"

export function FinalCta() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const rotate = useTransform(scrollYProgress, [0, 1], [-12, 18])
  const y = useTransform(scrollYProgress, [0, 1], [40, -40])
  const [three, setThree] = useState("loading")
  const showSvg = three !== "ready"

  return (
    <section ref={ref} className="relative px-4 pt-8 pb-24 sm:px-6 lg:pb-32">
      <Reveal
        variant="tilt"
        className="relative mx-auto max-w-6xl overflow-hidden rounded-[22px] border-2 border-border bg-main px-4 pt-32 pb-40 text-center shadow-brutal-xl sm:px-12 sm:py-32 lg:py-36"
      >
        <ThreeTiles className="absolute inset-0" onStatus={setThree} />
        {showSvg && (
          <>
            <motion.div aria-hidden="true" style={reduce ? undefined : { rotate, y }} className="absolute -top-10 -left-10 w-24 sm:-top-6 sm:-left-6 sm:w-36">
              <SelectionSquare color="#7ccbe0" className="w-full" />
            </motion.div>
            <motion.div aria-hidden="true" style={reduce ? undefined : { y }} className="absolute right-6 bottom-6 hidden w-24 sm:block">
              <Triangle fill="#fff4e6" className="w-full" />
            </motion.div>
            <HalfCircle className="absolute top-1/3 right-0 hidden w-10 sm:block" />
            <PlusMark className="absolute top-6 right-6 w-6 sm:top-10 sm:right-[18%] sm:w-8" color="#f25454" />
          </>
        )}

        <div className="pointer-events-none relative">
        <AnimeHeading className="mx-auto max-w-4xl text-5xl leading-[0.98] font-extrabold sm:text-7xl lg:text-8xl">
          Your next exam is a boss fight.
        </AnimeHeading>
        <p className="mx-auto mt-6 max-w-xl text-lg font-semibold sm:text-xl">
          Bring your notes and your friends. CramRumble brings the questions.
        </p>
        <div className="pointer-events-auto mt-10 flex w-full flex-col items-stretch gap-3 sm:inline-flex sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">
          <Magnetic className="w-full sm:w-auto">
            <Button
              size="lg"
              className="h-auto min-h-14 w-full bg-ink px-5 py-3 text-base font-bold whitespace-normal text-main sm:w-auto sm:px-8"
              onClick={() => navigate("/register")}
            >
              Create your first quiz <ArrowRightIcon className="size-5!" />
            </Button>
          </Magnetic>
          <Magnetic className="w-full sm:w-auto">
            <Button
              size="lg"
              variant="neutral"
              className="h-auto min-h-14 w-full px-5 py-3 text-base font-bold whitespace-normal sm:w-auto sm:px-8"
              render={<a href="#top" />}
              nativeButton={false}
            >
              I have a room code
            </Button>
          </Magnetic>
        </div>
        <p className="mt-8 hidden text-sm font-bold sm:block">Psst: click the tiles.</p>
        </div>
      </Reveal>
    </section>
  )
}
