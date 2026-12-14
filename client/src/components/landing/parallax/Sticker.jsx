import { cn } from "@/lib/utils"

import { Parallax } from "./Parallax"

const TONES = {
  cream: "bg-surface",
  main: "bg-main",
  sky: "bg-sky",
  tomato: "bg-tomato",
  lime: "bg-lime",
  periwinkle: "bg-periwinkle",
}

/** A tilted brutal sticker that floats on its own parallax layer. */
export function Sticker({ tone = "cream", tilt = -6, speed = -0.25, rotate = 0.012, className, children }) {
  return (
    <Parallax aria-hidden="true" speed={speed} rotate={rotate} className={cn("pointer-events-none absolute z-10", className)}>
      <div
        style={{ rotate: `${tilt}deg` }}
        className={cn(
          "inline-flex items-center gap-2 rounded-[12px] border-2 border-border px-4 py-2 text-lg font-extrabold whitespace-nowrap shadow-brutal-lg",
          TONES[tone],
        )}
      >
        {children}
      </div>
    </Parallax>
  )
}
