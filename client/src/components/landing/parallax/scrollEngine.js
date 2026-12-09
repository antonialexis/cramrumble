/**
 * One shared, lerped scroll value for every parallax layer and the 3D
 * background. A single rAF loop reads window.scrollY once per frame, eases a
 * `smooth` value toward it and tracks velocity, then hands that state to
 * subscribers. The loop sleeps as soon as scrolling settles.
 */
const state = { y: 0, smooth: 0, vel: 0, vw: 1, vh: 1 }
const subscribers = new Set()
const layoutListeners = new Set()

let started = false
let raf = 0
let last = 0
let layoutRaf = 0

const EASE = 0.12 // portion of the gap closed per 60 fps frame

function tick(now) {
  const dt = last ? Math.min(4, (now - last) / 16.667) : 1
  last = now
  const target = window.scrollY
  const prev = state.smooth
  state.smooth += (target - state.smooth) * (1 - Math.pow(1 - EASE, dt))
  if (Math.abs(target - state.smooth) < 0.1) state.smooth = target
  const v = (state.smooth - prev) / dt
  state.vel += (v - state.vel) * Math.min(1, 0.25 * dt)
  if (Math.abs(state.vel) < 0.02) state.vel = 0
  state.y = target

  subscribers.forEach((fn) => fn(state))

  if (state.smooth !== target || state.vel !== 0) {
    raf = requestAnimationFrame(tick)
  } else {
    raf = 0
    last = 0
  }
}

function wake() {
  if (!raf) raf = requestAnimationFrame(tick)
}

function measureSoon() {
  if (layoutRaf) return
  layoutRaf = requestAnimationFrame(() => {
    layoutRaf = 0
    state.vw = window.innerWidth
    state.vh = window.innerHeight
    layoutListeners.forEach((fn) => fn(state))
    subscribers.forEach((fn) => fn(state))
  })
}

function start() {
  if (started || typeof window === "undefined") return
  started = true
  state.y = state.smooth = window.scrollY
  state.vw = window.innerWidth
  state.vh = window.innerHeight
  window.addEventListener("scroll", wake, { passive: true })
  window.addEventListener("resize", measureSoon, { passive: true })
  new ResizeObserver(measureSoon).observe(document.body)
  document.fonts?.ready.then(measureSoon)
}

export function getScrollState() {
  return state
}

export function subscribeScroll(fn) {
  start()
  subscribers.add(fn)
  fn(state)
  return () => subscribers.delete(fn)
}

export function onScrollLayout(fn) {
  start()
  layoutListeners.add(fn)
  measureSoon()
  return () => layoutListeners.delete(fn)
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
