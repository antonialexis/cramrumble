/**
 * Shared pointer state. Mouse/pen drive the hover effects; touch positions are
 * tracked too (the 3D backdrop paints with them) but never trigger tilt or
 * magnet effects. A single rAF loop eases values and sleeps when idle.
 */
const state = {
  x: -9999, // raw client px
  y: -9999,
  sx: -9999, // eased
  sy: -9999,
  nx: 0, // eased, normalised to -1..1 across the viewport
  ny: 0,
  fine: false, // last input was mouse/pen
  inside: false,
  lastMove: 0,
  target: null,
}
const subs = new Set()
let started = false
let raf = 0
let last = 0

function tick(now) {
  const dt = last ? Math.min(4, (now - last) / 16.667) : 1
  last = now
  const k = 1 - Math.pow(1 - 0.2, dt)
  if (state.sx < -9000) {
    state.sx = state.x
    state.sy = state.y
  }
  state.sx += (state.x - state.sx) * k
  state.sy += (state.y - state.sy) * k
  const tnx = state.inside ? (state.x / window.innerWidth) * 2 - 1 : 0
  const tny = state.inside ? (state.y / window.innerHeight) * 2 - 1 : 0
  const k2 = 1 - Math.pow(1 - 0.08, dt)
  state.nx += (tnx - state.nx) * k2
  state.ny += (tny - state.ny) * k2

  let busy = false
  subs.forEach((fn) => {
    if (fn(state, dt)) busy = true
  })

  const settled =
    Math.abs(state.x - state.sx) < 0.2 &&
    Math.abs(state.y - state.sy) < 0.2 &&
    Math.abs(tnx - state.nx) < 0.001 &&
    Math.abs(tny - state.ny) < 0.001
  if (!settled || busy || now - state.lastMove < 250) raf = requestAnimationFrame(tick)
  else {
    raf = 0
    last = 0
  }
}

function wake() {
  if (!raf) raf = requestAnimationFrame(tick)
}

function onPointer(e) {
  if (e.pointerType === "touch") return
  state.x = e.clientX
  state.y = e.clientY
  state.fine = true
  state.inside = true
  state.target = e.target
  state.lastMove = performance.now()
  wake()
}
function onTouch(e) {
  const t = e.touches[0]
  if (!t) return
  state.x = t.clientX
  state.y = t.clientY
  state.fine = false
  state.lastMove = performance.now()
}
function onLeave(e) {
  if (e.relatedTarget) return
  state.inside = false
  state.target = null
  wake()
}

function start() {
  if (started || typeof window === "undefined") return
  started = true
  window.addEventListener("pointermove", onPointer, { passive: true })
  window.addEventListener("pointerdown", onPointer, { passive: true })
  window.addEventListener("touchstart", onTouch, { passive: true })
  window.addEventListener("touchmove", onTouch, { passive: true })
  document.addEventListener("mouseout", onLeave)
}

export function getPointer() {
  start()
  return state
}

/** fn(state, dt) runs every animated frame; return true to keep the loop awake. */
export function subscribePointer(fn) {
  start()
  subs.add(fn)
  wake()
  return () => subs.delete(fn)
}

export const hasFinePointer = () =>
  typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches
