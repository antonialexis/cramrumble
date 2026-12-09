import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { hasWebGL } from "./webgl"


/**
 * Lazy Three.js layer. Loads three only when the host is about to scroll into
 * view; reports "ready" or "fallback" so the parent can swap decorations.
 */
export function ThreeTiles({ className, onStatus }) {
  const ref = useRef(null)
  const [ready, setReady] = useState(false)
  const statusRef = useRef(onStatus)
  useEffect(() => {
    statusRef.current = onStatus
  }, [onStatus])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let disposed = false
    let api = null

    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        if (!hasWebGL()) {
          statusRef.current?.("fallback")
          return
        }
        try {
          const { createTileScene } = await import("./tileScene.js")
          // Build the scene in an idle slot so it never lands mid-scroll frame.
          await new Promise((r) =>
            window.requestIdleCallback ? window.requestIdleCallback(r, { timeout: 700 }) : setTimeout(r, 50),
          )
          if (disposed) return
          const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
          api = await createTileScene(el, { reduceMotion })
          if (disposed) {
            api.dispose()
            return
          }
          setReady(true)
          statusRef.current?.("ready")
        } catch {
          statusRef.current?.("fallback")
        }
      },
      { rootMargin: "500px 0px" },
    )
    io.observe(el)

    return () => {
      disposed = true
      io.disconnect()
      api?.dispose()
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        "transition-opacity duration-700 ease-(--ease-out-strong)",
        ready ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  )
}
