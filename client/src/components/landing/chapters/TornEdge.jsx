import { cn } from "@/lib/utils"

// Deterministic jagged edge, like a page ripped out of a notebook.
function tornPath(seed = 3, width = 1200, teeth = 64) {
  let s = seed
  const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  const step = width / teeth
  let d = `M0 40 L0 ${18 + rand() * 10}`
  for (let i = 1; i <= teeth; i++) {
    const x = i * step
    const y = i % 2 ? 4 + rand() * 12 : 16 + rand() * 18
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return `${d} L${width} 40 Z`
}

const PATH = tornPath()

/** Torn paper lip that sits on top of a section, coloured with currentColor. */
export function TornEdge({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 40"
      preserveAspectRatio="none"
      className={cn("pointer-events-none block h-6 w-full sm:h-9", className)}
    >
      <path d={PATH} fill="currentColor" />
    </svg>
  )
}
