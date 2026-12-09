import { animate, onScroll } from "animejs"

import { useAnimeScope } from "./useAnimeScope"

/**
 * "Stamp" effect for brutal cards marked with [data-stamp]: each card starts
 * pressed flat against the page (no shadow, tilted, lower) and lifts into
 * place as it scrolls up, scrubbed by scroll position.
 */
export function useStampPanels(ref, { shadow = 6 } = {}) {
  useAnimeScope(ref, (self) => {
    const panels = ref.current.querySelectorAll("[data-stamp]")
    if (self.matches.reduce) return
    const anims = [...panels].map((panel, i) =>
      animate(panel, {
        y: [90, 0],
        rotate: [i % 2 ? 5 : -5, 0],
        boxShadow: ["0px 0px 0px 0px #111", `${shadow}px ${shadow}px 0px 0px #111`],
        opacity: [0, 1],
        ease: "out(3)",
        autoplay: onScroll({
          target: panel,
          enter: "bottom top",
          leave: "bottom-=35% top",
          sync: true,
        }),
      }),
    )
    return () => anims.forEach((a) => a.revert())
  })
}
