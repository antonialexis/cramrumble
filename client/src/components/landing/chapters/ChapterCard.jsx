import { useEffect, useRef } from "react"
import { createTimeline, splitText, stagger, utils } from "animejs"

import { cn } from "@/lib/utils"

import { onScrollLayout, prefersReducedMotion, subscribeScroll } from "../parallax/scrollEngine"
import { subscribePointer } from "../pointer/pointerEngine"
import { TornEdge } from "./TornEdge"

const AFTER_BG = { transparent: "", cream: "bg-surface", ink: "bg-ink" }

// Deterministic scatter so the letters always fly in from the same places.
const scatter = (i, n, axis) => {
  const a = Math.sin((i + 1) * (axis === "x" ? 12.9898 : 78.233)) * 43758.5453
  const r = a - Math.floor(a)
  return axis === "x" ? (r - 0.5) * 1.6 + ((i - (n - 1) / 2) / n) * 0.6 : (r - 0.5) * 1.2
}

/**
 * Pinned chapter interstitial. The stage sticks for the height of the block
 * while scroll scrubs one anime.js timeline: letters assemble, the line and
 * stickers land, then the title zooms through and the stage irises shut onto
 * the next section. Stickers and the starfield lean with the cursor.
 */
export function ChapterCard({ chapter, total = 4 }) {
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const titleRef = useRef(null)
  const reduce = useRef(false)

  useEffect(() => {
    reduce.current = prefersReducedMotion()
    if (reduce.current) return
    const section = sectionRef.current
    const stage = stageRef.current
    const title = titleRef.current
    const q = (s) => stage.querySelectorAll(s)

    const split = splitText(title, { chars: true })
    const chars = split.chars
    const n = chars.length
    const vw = () => window.innerWidth
    const vh = () => window.innerHeight

    // Start states for everything that lands later in the timeline.
    utils.set(q("[data-ch-meta]"), { opacity: 0, y: 24 })
    utils.set(q("[data-ch-line]"), { opacity: 0, y: 40 })
    utils.set(q("[data-ch-chip]"), { scale: 0 })

    const tl = createTimeline({ autoplay: false, defaults: { ease: "linear" } })
    tl.add(chars, {
      x: { from: (_, i) => scatter(i, n, "x") * vw() * 0.5, to: 0 },
      y: { from: (_, i) => scatter(i, n, "y") * vh() * 0.6, to: 0 },
      rotate: { from: (_, i) => scatter(i + 3, n, "y") * 140, to: 0 },
      scale: { from: 0.35, to: 1 },
      opacity: { from: 0, to: 1 },
      duration: 420,
      ease: "out(3)",
      delay: stagger(16, { from: "center" }),
    }, 0)
      .add(q("[data-ch-meta]"), { opacity: [0, 1], y: [24, 0], duration: 160, ease: "out(2)", delay: stagger(40) }, 80)
      .add(q("[data-ch-line]"), { opacity: [0, 1], y: [40, 0], duration: 180, ease: "out(3)" }, 330)
      .add(q("[data-ch-chip]"), {
        scale: [0, 1],
        rotate: { from: (_, i) => (i % 2 ? 40 : -40), to: 0 },
        duration: 180,
        ease: "outBack(2.2)",
        delay: stagger(50),
      }, 300)
      .add(q("[data-ch-line], [data-ch-meta], [data-ch-chips]"), { opacity: 0, y: -50, duration: 150, ease: "in(2)" }, 640)
      .add(q("[data-ch-zoom]"), { scale: [1, 9], opacity: [1, 0], duration: 300, ease: "in(3)" }, 660)
      .add(stage, { clipPath: ["circle(150% at 50% 50%)", "circle(0% at 50% 50%)"], duration: 220, ease: "in(2)" }, 760)

    let top = 0
    let span = 1
    let visible = false
    const offLayout = onScrollLayout(() => {
      const r = section.getBoundingClientRect()
      top = r.top + window.scrollY
      span = Math.max(1, r.height - window.innerHeight)
    })
    tl.seek(0)
    const offScroll = subscribeScroll((s) => {
      const p = (s.smooth - top) / span
      visible = p > -1.2 && p < 1.1
      if (!visible) return
      // Finish slightly early so the iris is fully shut before the stage unpins.
      tl.seek(Math.min(1, Math.max(0, p / 0.92)) * tl.duration)
    })

    // Cursor parallax for stickers and the star layer.
    const layers = [...q("[data-depth]")].map((el) => ({ el, d: parseFloat(el.dataset.depth) }))
    const offPointer = subscribePointer((p) => {
      if (!visible) return false
      layers.forEach(({ el, d }) => {
        el.style.transform = `translate3d(${(p.nx * 34 * d).toFixed(1)}px, ${(p.ny * 24 * d).toFixed(1)}px, 0)`
      })
      return false
    })

    return () => {
      offLayout()
      offScroll()
      offPointer()
      tl.revert()
      split.revert()
      layers.forEach(({ el }) => (el.style.transform = ""))
    }
  }, [])

  const { id, index, title, kicker, line, chips, after } = chapter

  return (
    <section
      ref={sectionRef}
      id={id}
      data-chapter={index}
      data-chapter-label={title}
      aria-label={`Chapter ${index}: ${title}`}
      className={cn("relative h-[160lvh] motion-reduce:h-lvh", AFTER_BG[after])}
    >
      <TornEdge className="absolute inset-x-0 top-0 z-10 -translate-y-[calc(100%-1px)] text-ink" />
      <div
        ref={stageRef}
        className="sticky top-0 flex h-lvh items-center justify-center overflow-hidden bg-ink text-cream"
      >
        {/* star field */}
        <div data-depth="-0.35" className="absolute -inset-10" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(rgb(255_185_20/0.38)_1.2px,transparent_1.5px)] bg-size-[26px_26px]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#111_78%)]" />
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-24 flex items-center justify-between px-6 text-sm font-bold tracking-widest uppercase sm:px-12 [@media(max-height:480px)]:hidden">
          <span data-ch-meta className="tabular">
            Chapter {index}
            <span className="text-cream/50"> / {String(total).padStart(2, "0")}</span>
          </span>
          <span data-ch-meta className="text-main">{kicker}</span>
        </div>

        <div data-ch-chips className="absolute inset-0" aria-hidden="true">
          {chips.map((c) => (
            <div key={c.text} data-depth={c.depth} className={cn("absolute", c.pos)}>
              <span
                data-ch-chip
                style={{ rotate: `${c.tilt}deg` }}
                className={cn(
                  "inline-block rounded-[12px] border-2 border-cream px-3 py-1.5 text-sm font-extrabold whitespace-nowrap text-ink shadow-[4px_4px_0_0_#fff4e6] sm:px-5 sm:py-2.5 sm:text-xl",
                  c.tone,
                )}
              >
                {c.text}
              </span>
            </div>
          ))}
        </div>

        <div className="relative px-4 text-center">
          <div data-ch-zoom className="origin-center">
            <h2
              ref={titleRef}
              className="text-[clamp(3rem,min(18vw,24vh),19rem)] leading-[0.85] font-black tracking-[-0.04em] text-main [text-shadow:0.045em_0.045em_0_#f25454]"
            >
              {title}
            </h2>
          </div>
          <p data-ch-line className="mx-auto mt-6 max-w-md text-lg font-semibold text-cream/85 sm:text-2xl [@media(max-height:480px)]:mt-3 [@media(max-height:480px)]:text-base">
            {line}
          </p>
        </div>
      </div>
    </section>
  )
}
