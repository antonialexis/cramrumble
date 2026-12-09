import { useRef } from "react"
import { animate, onScroll } from "animejs"

import { cn } from "@/lib/utils"

import { useAnimeScope } from "./useAnimeScope"

/** Page scroll progress, scrubbed by anime.js. */
export function ScrollProgress({ className }) {
  const ref = useRef(null)

  useAnimeScope(ref, () => {
    const anim = animate(ref.current, {
      scaleX: [0, 1],
      ease: "linear",
      autoplay: onScroll({
        target: document.documentElement,
        enter: "top top",
        leave: "bottom bottom",
        sync: true,
      }),
    })
    return () => anim.revert()
  })

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none h-[5px] origin-left scale-x-0 bg-tomato", className)}
    />
  )
}
