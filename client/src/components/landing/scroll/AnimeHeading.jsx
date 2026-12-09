import { useRef } from "react"
import { animate, onScroll, splitText, stagger, utils } from "animejs"

import { useAnimeScope } from "./useAnimeScope"

/**
 * Section heading whose words rise out of a clipping mask, one after another,
 * when the heading scrolls into view. Plays once.
 */
export function AnimeHeading({ as: Tag = "h2", className, children }) {
  const ref = useRef(null)

  useAnimeScope(ref, (self) => {
    if (self.matches.reduce) return
    const el = ref.current
    const split = splitText(el, { words: { wrap: "clip" } })
    // The clip masks hug the line box, which is shorter than the glyphs with
    // tight heading leading: pad them so tails (g, y, p) and accents aren't cut,
    // and pull the padding back with negative margins so layout is unchanged.
    split.words.forEach((w) => {
      const mask = w.parentElement
      if (!mask || mask === el) return
      mask.style.padding = "0.06em 0.08em 0.2em"
      mask.style.margin = "-0.06em -0.08em -0.2em"
      mask.style.verticalAlign = "top"
    })
    utils.set(split.words, { y: "108%", rotate: 4 })
    const anim = animate(split.words, {
      y: "0%",
      rotate: 0,
      duration: 950,
      delay: stagger(60),
      ease: "out(4)",
      autoplay: onScroll({
        target: el,
        enter: "bottom-=8% top",
        sync: "play",
        repeat: false,
      }),
    })
    return () => {
      anim.revert()
      split.revert()
    }
  })

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}
