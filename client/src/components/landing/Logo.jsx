import { cn } from "@/lib/utils"

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden="true">
      <rect x="1.5" y="1.5" width="37" height="37" rx="6" fill="#111" />
      <rect x="5" y="5" width="30" height="30" rx="3.5" fill="#ffde21" stroke="#111" strokeWidth="2" />
      <path
        d="M22.5 8.5 12.5 22h7l-2 9.5L28 17.5h-7.2l1.7-9Z"
        fill="#111"
        stroke="#111"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({ className }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-xl font-extrabold tracking-tight">
        Cram<span className="text-tomato [-webkit-text-stroke:0.6px_#111]">Rumble</span>
      </span>
    </span>
  )
}
