import { prefersReducedMotion } from "../parallax/scrollEngine"
import { hasFinePointer, subscribePointer } from "./pointerEngine"

/**
 * Delegated hover physics for the whole page:
 *  [data-tilt="6"]       3D tilt toward the cursor (max degrees) and sets
 *                        --gx/--gy/--glare for any [data-glare] inside it
 *  [data-magnetic=".3"]  pulls toward the cursor while hovered
 * One subscriber, one read pass and one write pass per frame.
 */
const live = new Map() // el -> { kind, cur: {a,b,g}, goal: {a,b,g}, gx, gy }

function entry(el, kind) {
  let e = live.get(el)
  if (!e) {
    e = { kind, cur: { a: 0, b: 0, g: 0 }, goal: { a: 0, b: 0, g: 0 }, gx: 50, gy: 50 }
    live.set(el, e)
  }
  return e
}

export function startInteractions() {
  if (prefersReducedMotion() || !hasFinePointer()) return () => {}

  return subscribePointer((p, dt) => {
    const t = p.inside && p.target instanceof Element ? p.target : null
    const tiltEl = t?.closest("[data-tilt]")
    const magEl = t?.closest("[data-magnetic]")
    if (tiltEl) entry(tiltEl, "tilt")
    if (magEl) entry(magEl, "mag")
    if (!live.size) return false

    // Read pass
    live.forEach((e, el) => {
      const hovered = el === tiltEl || el === magEl
      if (!hovered) {
        e.goal.a = e.goal.b = e.goal.g = 0
        return
      }
      const r = el.getBoundingClientRect()
      const px = (p.x - r.left) / r.width
      const py = (p.y - r.top) / r.height
      if (e.kind === "tilt") {
        const max = parseFloat(el.dataset.tilt) || 6
        e.goal.a = (0.5 - py) * max * 2 // rotateX
        e.goal.b = (px - 0.5) * max * 2 // rotateY
        e.goal.g = 1
        e.gx = px * 100
        e.gy = py * 100
      } else {
        const s = parseFloat(el.dataset.magnetic) || 0.3
        e.goal.a = (p.x - (r.left + r.width / 2)) * s
        e.goal.b = (p.y - (r.top + r.height / 2)) * s
      }
    })

    // Write pass
    let busy = false
    const k = 1 - Math.pow(1 - 0.14, dt)
    live.forEach((e, el) => {
      const c = e.cur
      c.a += (e.goal.a - c.a) * k
      c.b += (e.goal.b - c.b) * k
      c.g += (e.goal.g - c.g) * k
      const resting = Math.abs(c.a) < 0.01 && Math.abs(c.b) < 0.01 && e.goal.a === 0 && e.goal.b === 0
      if (resting) {
        el.style.transform = ""
        el.style.removeProperty("--glare")
        live.delete(el)
        return
      }
      busy = true
      if (e.kind === "tilt") {
        el.style.transform = `perspective(1000px) rotateX(${c.a.toFixed(2)}deg) rotateY(${c.b.toFixed(2)}deg)`
        el.style.setProperty("--gx", `${e.gx.toFixed(1)}%`)
        el.style.setProperty("--gy", `${e.gy.toFixed(1)}%`)
        el.style.setProperty("--glare", c.g.toFixed(3))
      } else {
        el.style.transform = `translate3d(${c.a.toFixed(2)}px, ${c.b.toFixed(2)}px, 0)`
      }
    })
    return busy
  })
}
