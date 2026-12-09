import { onScrollLayout, subscribeScroll } from "./scrollEngine"

/**
 * Batched parallax: every registered layer is measured in one read pass on
 * layout changes, and written in one pass per frame (transforms only).
 */
const items = new Set()
let unsub = null

function measure(state) {
  const sy = window.scrollY
  // Read pass only.
  items.forEach((it) => {
    const r = it.outer.getBoundingClientRect()
    it.center = r.top + sy + r.height / 2
    it.half = r.height / 2
    it.visible = r.width > 0 || r.height > 0
  })
  update(state)
}

function update(state) {
  const mid = state.smooth + state.vh / 2
  const reach = state.vh * 1.25
  const skew = Math.max(-14, Math.min(14, -state.vel * 0.3))
  items.forEach((it) => {
    if (!it.visible) return
    const d = it.center - mid
    if (Math.abs(d) > reach + (it.half || 0)) return
    const { speed, x, rotate, scale, skew: useSkew } = it.cfg
    const ty = -d * speed
    const tx = -d * x
    const r = d * rotate
    const s = 1 + Math.abs(d) * -scale
    const t = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0)` +
      (r ? ` rotate(${r.toFixed(2)}deg)` : "") +
      (scale ? ` scale(${s.toFixed(4)})` : "") +
      (useSkew && skew ? ` skewX(${skew.toFixed(2)}deg)` : "")
    if (t !== it.last) {
      it.inner.style.transform = t
      it.last = t
    }
  })
}

let unlayout = null
export function registerParallax(item) {
  items.add(item)
  if (!unsub) {
    unlayout = onScrollLayout(measure)
    unsub = subscribeScroll(update)
  } else {
    const r = item.outer.getBoundingClientRect()
    item.center = r.top + window.scrollY + r.height / 2
    item.half = r.height / 2
    item.visible = true
  }
  return () => {
    items.delete(item)
    if (!items.size) {
      unsub?.()
      unlayout?.()
      unsub = unlayout = null
    }
  }
}
