import { useEffect, useRef, useState } from "react"
import { createDrawable, createTimeline, onScroll, utils } from "animejs"

import { useAnimeScope } from "./useAnimeScope"

/**
 * A pen-tool bezier that links the "how it works" panels and draws itself as
 * you scroll, with editor-style anchor squares popping in along the way.
 * Desktop only: on stacked layouts the panels carry the motion on their own.
 */
export function PenConnector({ containerRef }) {
  const svgRef = useRef(null)
  const [geo, setGeo] = useState(null)

  // Measure the panels and build the curve between them.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const measure = () => {
      const panels = [...container.querySelectorAll("[data-stamp]")]
      if (panels.length < 3 || window.innerWidth < 1024) {
        setGeo(null)
        return
      }
      const box = container.getBoundingClientRect()
      // Measure the untransformed grid cells: the cards themselves may be
      // mid-way through their scroll-driven lift.
      const r = panels.map((p) => {
        const b = p.parentElement.getBoundingClientRect()
        return { left: b.left - box.left, right: b.right - box.left, top: b.top - box.top, width: b.width }
      })
      const A = { x: r[0].right - 34, y: r[0].top - 2 }
      const B = { x: r[1].left + r[1].width * 0.55, y: r[1].top - 2 }
      const C = { x: r[2].left + r[2].width * 0.5, y: r[2].top - 2 }
      const lift = 70
      const d = [
        `M ${A.x} ${A.y}`,
        `C ${A.x + 40} ${A.y - lift}, ${B.x - 80} ${B.y - lift * 1.2}, ${B.x} ${B.y}`,
        `C ${B.x + 60} ${B.y - lift}, ${C.x - 70} ${C.y - lift}, ${C.x} ${C.y}`,
      ].join(" ")
      setGeo({ d, A, B, C, w: box.width, h: box.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(container)
    window.addEventListener("resize", measure)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [containerRef])

  useAnimeScope(
    svgRef,
    (self) => {
      if (!geo || !svgRef.current) return
      const svg = svgRef.current
      const [line] = createDrawable(svg.querySelector("path"))
      const nodes = svg.querySelectorAll("[data-node]")
      if (self.matches.reduce) return
      utils.set(nodes, { scale: 0 })
      const tl = createTimeline({
        defaults: { ease: "linear" },
        autoplay: onScroll({
          target: containerRef.current,
          enter: "bottom-=10% top",
          leave: "center+=10% top",
          sync: true,
        }),
      })
      tl.add(nodes[0], { scale: [0, 1], duration: 120, ease: "outBack(2)" })
        .add(line, { draw: ["0 0", "0 0.5"], duration: 500 })
        .add(nodes[1], { scale: [0, 1], duration: 120, ease: "outBack(2)" })
        .add(line, { draw: ["0 0.5", "0 1"], duration: 500 })
        .add(nodes[2], { scale: [0, 1], duration: 120, ease: "outBack(2)" })
      return () => tl.revert()
    },
    [geo],
  )

  if (!geo) return null

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 hidden overflow-visible lg:block"
      width={geo.w}
      height={geo.h}
      viewBox={`0 0 ${geo.w} ${geo.h}`}
    >
      <path d={geo.d} fill="none" stroke="#111" strokeWidth="3.5" strokeLinecap="round" />
      {[geo.A, geo.B, geo.C].map((p, i) => (
        <g key={i} data-node style={{ transformOrigin: `${p.x}px ${p.y}px`, transformBox: "view-box" }}>
          <rect x={p.x - 8} y={p.y - 8} width="16" height="16" fill={i === 1 ? "#ffde21" : "#fff"} stroke="#111" strokeWidth="3" />
        </g>
      ))}
    </svg>
  )
}
