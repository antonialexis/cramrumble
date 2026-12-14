import { useEffect, useRef } from "react"

import { isReducedMotion } from "@/lib/preferences"
import { cn } from "@/lib/utils"

const HOST =
  "button,a,label,[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=radio],[role=option],[role=switch],[data-snap-host]"

/**
 * A Snapicon (snapicon.dev) whose micro-animation plays when the control it
 * sits in is hovered or focused, not only the glyph itself. Stroke matches
 * the 2px neobrutalist line weight. Stays still when motion is reduced.
 */
export function Snap({ icon: Icon, size = 16, strokeWidth = 2, className, ...props }) {
  const icon = useRef(null)
  const host = useRef(null)

  useEffect(() => {
    const el = host.current?.closest(HOST)
    if (!el) return
    // Keyboard focus animates too, but focus handed back by a closing dialog or menu does not.
    const on = (e) => {
      if (isReducedMotion()) return
      if (e.type === "focus" && !el.matches(":focus-visible")) return
      icon.current?.startAnimation()
    }
    const off = () => icon.current?.stopAnimation()
    el.addEventListener("pointerenter", on)
    el.addEventListener("pointerleave", off)
    el.addEventListener("focus", on)
    el.addEventListener("blur", off)
    return () => {
      el.removeEventListener("pointerenter", on)
      el.removeEventListener("pointerleave", off)
      el.removeEventListener("focus", on)
      el.removeEventListener("blur", off)
    }
  }, [])

  return (
    <span ref={host} aria-hidden="true" className={cn("inline-flex shrink-0 items-center justify-center", className)}>
      <Icon ref={icon} trigger="manual" size={size} strokeWidth={strokeWidth} {...props} />
    </span>
  )
}
