import { cn } from "@/lib/utils"

/** Crisp geometric pieces from the editor-canvas look in the reference. */

export function SelectionSquare({ className, color = "#5fbf45" }) {
  return (
    <svg viewBox="0 0 100 100" className={cn("overflow-visible", className)} aria-hidden="true">
      <rect x="10" y="10" width="80" height="80" fill={color} stroke="#111" strokeWidth="3" />
      {[
        [10, 10],
        [90, 10],
        [10, 90],
        [90, 90],
        [50, 10],
        [50, 90],
        [10, 50],
        [90, 50],
      ].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 5} y={y - 5} width="10" height="10" fill="#fff" stroke="#111" strokeWidth="2.5" />
      ))}
    </svg>
  )
}

export function Triangle({ className, fill = "none" }) {
  return (
    <svg viewBox="0 0 100 90" className={cn("overflow-visible", className)} aria-hidden="true">
      <path d="M50 6 94 84H6Z" fill={fill} stroke="#111" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
}

export function PlusMark({ className, color = "#111" }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("overflow-visible", className)} aria-hidden="true">
      <path d="M20 4v32M4 20h32" stroke={color} strokeWidth="4" strokeLinecap="square" />
    </svg>
  )
}

export function GridPatch({ className }) {
  return (
    <svg viewBox="0 0 120 80" className={cn("overflow-visible", className)} aria-hidden="true">
      <rect x="20" y="8" width="96" height="30" fill="#ffde21" />
      {[0, 1, 2, 3].map((i) => (
        <path key={`h${i}`} d={`M0 ${14 + i * 16}H110`} stroke="#111" strokeWidth="2" />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={`v${i}`} d={`M${16 + i * 22} 0V76`} stroke="#111" strokeWidth="2" />
      ))}
    </svg>
  )
}

export function HalfCircle({ className, color = "#f25454" }) {
  return (
    <svg viewBox="0 0 60 100" className={cn("overflow-visible", className)} aria-hidden="true">
      <path d="M0 0a50 50 0 0 1 0 100Z" fill={color} />
    </svg>
  )
}

export function PenNode({ className }) {
  return (
    <svg viewBox="0 0 160 60" className={cn("overflow-visible", className)} aria-hidden="true">
      <path d="M10 50C40 4 120 4 150 50" fill="none" stroke="#111" strokeWidth="3" />
      <rect x="2" y="42" width="16" height="16" fill="#fff" stroke="#111" strokeWidth="3" />
      <rect x="142" y="42" width="16" height="16" fill="#fff" stroke="#111" strokeWidth="3" />
      <circle cx="80" cy="16" r="8" fill="#fff" stroke="#111" strokeWidth="3" />
    </svg>
  )
}

export function DotGrid({ className, cols = 5, rows = 4 }) {
  return (
    <svg viewBox={`0 0 ${cols * 14} ${rows * 14}`} className={className} aria-hidden="true">
      {Array.from({ length: cols * rows }, (_, i) => (
        <circle key={i} cx={(i % cols) * 14 + 4} cy={Math.floor(i / cols) * 14 + 4} r="2.2" fill="#111" />
      ))}
    </svg>
  )
}

export function Squiggle({ className }) {
  return (
    <svg viewBox="0 0 200 24" className={cn("overflow-visible", className)} aria-hidden="true" preserveAspectRatio="none">
      <path
        d="M2 14c16-12 32-12 48 0s32 12 48 0 32-12 48 0 32 12 48 0"
        fill="none"
        stroke="#f25454"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  )
}
