/**
 * Shared VFX canvas + loop.
 *
 * One fixed, click-through canvas over the page. Effects draw in three passes
 * every frame:
 *   back  - starbursts and smoke that should sit *behind* a control
 *   holes - the live shape of that control is cut out of the back layer, read
 *           from the DOM each frame so it follows shakes, tilts and presses
 *   front - shards, streaks, sparks and dust that fly in front
 * The loop runs only while an effect is alive.
 */

export const COLORS = {
  // Ink and volt only: effects read as print marks, not cartoon confetti.
  line: "#121214",
  peri: "#ffd21a",
  periSoft: "rgba(255, 210, 26, 0.35)",
  periPale: "rgba(255, 253, 248, 0.96)",
  shade: "rgba(18, 18, 20, 0.16)",
  white: "rgba(255, 253, 248, 0.98)",
  pink: "#ffd21a",
  gold: "#ffd21a",
  ink: "#121214",
}

export const TAU = Math.PI * 2
export const rand = (a, b) => a + Math.random() * (b - a)
export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t)
export const easeOut = (t) => 1 - (1 - t) ** 3
export const easeOutBack = (t) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2

export const lowEnd =
  typeof window !== "undefined" &&
  ((navigator.hardwareConcurrency ?? 8) <= 4 || window.matchMedia("(pointer: coarse)").matches)

let canvas = null
let ctx = null
let dpr = 1
let vw = 0
let vh = 0
let raf = 0
let last = 0
const effects = []
const MAX_EFFECTS = lowEnd ? 18 : 36

function ensureCanvas() {
  if (!canvas) {
    canvas = document.createElement("canvas")
    canvas.setAttribute("aria-hidden", "true")
    canvas.dataset.vfx = "layer"
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;contain:strict"
    document.body.appendChild(canvas)
    ctx = canvas.getContext("2d")
  }
  const nd = Math.min(window.devicePixelRatio || 1, lowEnd ? 1.5 : 2)
  if (window.innerWidth !== vw || window.innerHeight !== vh || nd !== dpr) {
    vw = window.innerWidth
    vh = window.innerHeight
    dpr = nd
    canvas.width = Math.round(vw * dpr)
    canvas.height = Math.round(vh * dpr)
  }
}

export function resizeLayer() {
  if (canvas) ensureCanvas()
}

export function disposeLayer() {
  cancelAnimationFrame(raf)
  raf = 0
  effects.length = 0
  canvas?.remove()
  canvas = null
  ctx = null
  vw = vh = 0 // force the next canvas to be sized
}

/** True when the element (or an ancestor) is position: fixed, so it ignores page scroll. */
export function isFixed(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (getComputedStyle(n).position === "fixed") return true
  }
  return false
}

/**
 * Add an effect: { life, fixed?, step?(dt,t), back?(ctx,t,e), hole?(ctx,t,e), front?(ctx,t,e), alive?() }
 * Coordinates are viewport coordinates at spawn time; the effect then rides
 * page scroll (unless `fixed`), so a burst stays glued to its control.
 * e.dx / e.dy hold the current scroll offset for effects that read live DOM positions.
 */
export function spawn(effect) {
  ensureCanvas()
  effect.t = effect.t ?? 0
  effect.sx0 = window.scrollX
  effect.sy0 = window.scrollY
  effect.dx = 0
  effect.dy = 0
  if (effects.length >= MAX_EFFECTS) effects.shift()
  effects.push(effect)
  if (!raf) {
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }
  return effect
}

function frame(now) {
  const dt = Math.max(0, Math.min(0.034, (now - last) / 1000))
  last = now
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, vw, vh)
  ctx.lineJoin = "round"
  ctx.lineCap = "round"

  const sx = window.scrollX
  const sy = window.scrollY
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]
    e.dx = e.fixed ? 0 : e.sx0 - sx
    e.dy = e.fixed ? 0 : e.sy0 - sy
    e.t += dt
    e.step?.(dt, e.t, e)
    const done = e.alive ? !e.alive() : e.t >= e.life
    if (done) effects.splice(i, 1)
  }

  for (const e of effects) if (e.back) draw(e.back, e, true)
  ctx.globalCompositeOperation = "destination-out"
  for (const e of effects) if (e.hole) draw(e.hole, e, false)
  ctx.globalCompositeOperation = "source-over"
  for (const e of effects) if (e.front) draw(e.front, e, true)

  if (effects.length) raf = requestAnimationFrame(frame)
  else {
    ctx.clearRect(0, 0, vw, vh)
    raf = 0
  }
}

function draw(fn, e, follow) {
  ctx.save()
  ctx.globalAlpha = 1
  ctx.fillStyle = COLORS.white
  if (follow && (e.dx || e.dy)) ctx.translate(e.dx, e.dy)
  fn(ctx, e.t, e)
  ctx.restore()
}

/* ---------- Geometry ---------- */

/**
 * The element's current on-screen box: centre, layout size, rotation and scale,
 * including running animations (computed transform) and the individual
 * rotate/scale properties Tailwind uses.
 */
export function liveShape(el) {
  if (!el?.isConnected) return null
  const r = el.getBoundingClientRect()
  if (!r.width && !r.height) return null
  const cs = getComputedStyle(el)
  let angle = 0
  let scale = 1
  if (cs.transform && cs.transform !== "none") {
    const m = new DOMMatrixReadOnly(cs.transform)
    angle = Math.atan2(m.b, m.a)
    scale = Math.hypot(m.a, m.b)
  }
  if (cs.rotate && cs.rotate !== "none") angle += (parseFloat(cs.rotate) * Math.PI) / 180
  if (cs.scale && cs.scale !== "none") scale *= parseFloat(cs.scale) || 1
  return {
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
    w: el.offsetWidth * scale,
    h: el.offsetHeight * scale,
    angle,
    radius: parseFloat(cs.borderTopLeftRadius) || 0,
    rect: r,
  }
}

export function roundRectPath(c, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  c.beginPath()
  c.moveTo(x + rr, y)
  c.arcTo(x + w, y, x + w, y + h, rr)
  c.arcTo(x + w, y + h, x, y + h, rr)
  c.arcTo(x, y + h, x, y, rr)
  c.arcTo(x, y, x + w, y, rr)
  c.closePath()
}

/** Cut the element's live shape out of whatever was drawn so far. */
export function cutOut(c, el, pad = 1.5) {
  const s = liveShape(el)
  if (!s) return
  c.translate(s.cx, s.cy)
  c.rotate(s.angle)
  roundRectPath(c, -s.w / 2 - pad, -s.h / 2 - pad, s.w + pad * 2, s.h + pad * 2, s.radius + pad)
  c.fill()
}

/* ---------- Shared drawing primitives ---------- */

export function makeCloud(n = 3 + Math.floor(Math.random() * 2)) {
  const blobs = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.4, 0.4)
    const d = i === 0 ? 0 : rand(0.35, 0.6)
    blobs.push([Math.cos(a) * d, Math.sin(a) * d * 0.8, i === 0 ? 0.62 : rand(0.4, 0.52)])
  }
  return blobs
}

/** Puffy outlined cloud: outline pass, fill pass, then a soft shade. */
export function drawCloud(c, x, y, s, blobs, rot = 0, alpha = 1) {
  if (s < 0.6 || alpha <= 0.01) return
  c.save()
  c.globalAlpha = alpha
  c.translate(x, y)
  c.rotate(rot)
  c.fillStyle = COLORS.line
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(bx * s, by * s, br * s + 1.8, 0, TAU)
    c.fill()
  }
  c.fillStyle = COLORS.white
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(bx * s, by * s, br * s, 0, TAU)
    c.fill()
  }
  c.fillStyle = COLORS.shade
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(bx * s + br * s * 0.28, by * s + br * s * 0.32, br * s * 0.6, 0, TAU)
    c.fill()
  }
  c.restore()
}

export function makeShard() {
  const n = 4 + Math.floor(Math.random() * 2)
  const pts = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.25, 0.25)
    const r = i % 2 ? rand(0.55, 0.8) : rand(0.85, 1.15)
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.7])
  }
  return pts
}

/** Faceted crystal shard (pale periwinkle with a white facet). */
export function drawShard(c, x, y, s, rot, pts, alpha = 1) {
  if (s < 0.5) return
  c.save()
  c.globalAlpha = alpha
  c.translate(x, y)
  c.rotate(rot)
  c.scale(s, s)
  c.beginPath()
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)))
  c.closePath()
  c.fillStyle = COLORS.periPale
  c.fill()
  c.beginPath()
  c.moveTo(pts[0][0], pts[0][1])
  c.lineTo(0, 0)
  c.lineTo(pts[1][0], pts[1][1])
  c.closePath()
  c.fillStyle = COLORS.white
  c.fill()
  c.beginPath()
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)))
  c.closePath()
  c.lineWidth = 1.8 / s
  c.strokeStyle = COLORS.line
  c.stroke()
  c.restore()
}

/** Tapered streak from radius r0 → r1 along angle a (thick at the head). */
export function drawStreak(c, x, y, a, tail, head, width, color, sx = 1) {
  if (head - tail < 0.5) return
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const px = -sin * width
  const py = cos * width
  c.beginPath()
  c.moveTo(x + cos * tail * sx, y + sin * tail)
  c.lineTo(x + cos * head * sx + px, y + sin * head + py)
  c.lineTo(x + cos * (head + width * 1.5) * sx, y + sin * (head + width * 1.5))
  c.lineTo(x + cos * head * sx - px, y + sin * head - py)
  c.closePath()
  c.fillStyle = color
  c.fill()
}

export function drawSpark(c, x, y, s, color = COLORS.gold) {
  if (s < 0.4) return
  c.beginPath()
  c.moveTo(x, y - s * 1.5)
  c.quadraticCurveTo(x, y, x + s, y)
  c.quadraticCurveTo(x, y, x, y + s * 1.5)
  c.quadraticCurveTo(x, y, x - s, y)
  c.quadraticCurveTo(x, y, x, y - s * 1.5)
  c.fillStyle = color
  c.fill()
  c.lineWidth = 1.4
  c.strokeStyle = COLORS.line
  c.stroke()
}

/* ---------- Particle helpers ---------- */

/** A smoke puff that drifts, swells, then thins out. */
export function puff({ x, y, vx = 0, vy = 0, size, life, delay = 0, drag = 0.02, rise = 30 }) {
  return { x, y, vx, vy, size, life, t: -delay, drag, rise, rot: rand(0, TAU), blobs: makeCloud() }
}

export function stepPuff(p, dt) {
  p.t += dt
  if (p.t < 0 || p.t > p.life) return
  const d = Math.pow(p.drag, dt)
  p.vx *= d
  p.vy = p.vy * d - p.rise * dt
  p.x += p.vx * dt
  p.y += p.vy * dt
}

export function renderPuff(c, p) {
  if (p.t < 0 || p.t > p.life) return
  const q = p.t / p.life
  const grow = 0.45 + easeOut(clamp01(q / 0.6)) * 0.75
  const shrink = q > 0.6 ? 1 - easeOut((q - 0.6) / 0.4) * 0.55 : 1
  const alpha = q > 0.55 ? 1 - (q - 0.55) / 0.45 : 1
  drawCloud(c, p.x, p.y, p.size * grow * shrink, p.blobs, p.rot, alpha)
}

/** A shard with gravity and spin. */
export function shard({ x, y, a, speed, size, life, delay = 0, lift = 140 }) {
  return {
    x,
    y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed - lift,
    rot: rand(0, TAU),
    vr: rand(-14, 14),
    size,
    life,
    t: -delay,
    pts: makeShard(),
  }
}

export function stepShard(p, dt) {
  p.t += dt
  if (p.t < 0 || p.t > p.life) return
  const d = Math.pow(0.08, dt)
  p.vx *= d
  p.vy = p.vy * d + 1250 * dt
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.rot += p.vr * dt
}

export function renderShard(c, p) {
  if (p.t < 0 || p.t > p.life) return
  const q = p.t / p.life
  drawShard(c, p.x, p.y, p.size * (q < 0.75 ? 1 : 1 - (q - 0.75) / 0.25), p.rot, p.pts)
}
