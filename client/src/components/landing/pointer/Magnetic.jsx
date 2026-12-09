import { cn } from "@/lib/utils"

/** Wrap a button so it leans toward the cursor while hovered. */
export function Magnetic({ strength = 0.3, className, children }) {
  return (
    <span data-magnetic={strength} className={cn("inline-flex will-change-transform", className)}>
      {children}
    </span>
  )
}
