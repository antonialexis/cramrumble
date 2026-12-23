import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

import { prefersReducedMotion } from "../parallax/scrollEngine"
import { hasWebGL } from "./webgl"

/**
 * Fixed 3D backdrop behind the whole page. Loaded once the browser is idle so
 * it never competes with first paint; the CSS dot grid shows until then (and
 * stays if WebGL is unavailable).
 */
export function BackgroundField({ theme = "light" }) {
  const ref = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Skip heavy WebGL 3D background on mobile/coarse-pointer devices for battery & performance.
    if (typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px), (pointer: coarse)")?.matches) {
      return
    }
    let disposed = false
    let api = null
    async function boot() {
      if (disposed || !ref.current || !hasWebGL()) return
      try {
        const { createBackgroundScene } = await import("./backgroundScene.js")
        if (disposed) return
        api = createBackgroundScene(ref.current, { reduceMotion: prefersReducedMotion(), theme })
        setReady(true)
      } catch {
        /* keep the CSS background */
      }
    }
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(boot, { timeout: 1500 })
      : window.setTimeout(boot, 600)
    return () => {
      disposed = true
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
      api?.dispose()
    }
  }, [theme])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh transition-opacity duration-1000 ease-(--ease-out-strong)",
        ready ? "opacity-100" : "opacity-0",
      )}
    />
  )
}
