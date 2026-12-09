import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"

import { registerParallax } from "./registry"
import { prefersReducedMotion } from "./scrollEngine"

/**
 * Scroll parallax layer. The outer box stays put (it is what gets measured);
 * the inner box is moved.
 *  speed  > 0 drifts slower than the page (feels far), < 0 faster (feels near)
 *  x      horizontal drift per scrolled px
 *  rotate degrees per px of distance from the viewport centre
 *  skew   lean with scroll velocity
 */
export function Parallax({
  speed = 0.2,
  x = 0,
  rotate = 0,
  scale = 0,
  skew = false,
  className,
  innerClassName,
  children,
  ...rest
}) {
  const outer = useRef(null)
  const inner = useRef(null)

  useEffect(() => {
    if (prefersReducedMotion() || !outer.current || !inner.current) return
    const el = inner.current
    const off = registerParallax({
      outer: outer.current,
      inner: el,
      cfg: { speed, x, rotate, scale, skew },
      center: 0,
      visible: true,
      last: "",
    })
    return () => {
      off()
      el.style.transform = ""
    }
  }, [speed, x, rotate, scale, skew])

  return (
    <div ref={outer} className={className} {...rest}>
      <div ref={inner} className={cn("will-change-transform", innerClassName)}>
        {children}
      </div>
    </div>
  )
}
