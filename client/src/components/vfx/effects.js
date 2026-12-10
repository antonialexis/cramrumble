/**
 * One effect per kind of control, all in the same hand-drawn sakuga language:
 * periwinkle-outlined white smoke, glassy shards, pink speed streaks, and
 * see-through starbursts, so nothing paints an opaque slab over the page.
 *
 *   impact   primary buttons      flash frame, shake, starburst, side smoke, shards
 *   accent   secondary buttons    corner accent ticks, two small puffs, light shake
 *   mini     icon / tiny buttons  small burst, ticks, two puffs
 *   slash    checkbox ticked      crescent slash with speed lines and shards
 *   pop      selected cards/radio ring + spinning stars
 *   smear    switch               comet smear behind the thumb, dust where it lands
 *   land     tab change           tab drops and squashes, dust kicks out on both sides
 *   keyDust  typing               dust kicked back from the caret, pink tick fan
 *   focus    field focus          two speed lines sweep under the field
 *   toastIn  toast appears        streaks behind it, dust where it lands
 *   tipPop   tooltip appears      springs out with emphasis ticks
 *   trail    slider drag          smoke trail behind the thumb, burst on fling
 *   ride     progress bar         a cloud rides the bar's edge as it fills
 */
import {
  COLORS as C,
  TAU,
  clamp01,
  cutOut,
  drawSpark,
  drawStreak,
  easeOut,
  easeOutBack,
  isFixed,
  liveShape,
  lowEnd,
  puff,
  rand,
  renderPuff,
  renderShard,
  shard,
  spawn,
  stepPuff,
  stepShard,
} from "./engine"

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/* ---------- Motion on the element itself (WAAPI, added on top of its own transforms) ---------- */

const running = new WeakMap()
function play(el, key, keyframes, opts) {
  if (!el?.animate) return null
  let map = running.get(el)
  if (!map) running.set(el, (map = {}))
  map[key]?.cancel()
  const anim = el.animate(keyframes, { easing: "cubic-bezier(.2,.75,.3,1)", ...opts })
  map[key] = anim
  return anim
}

export function shake(el, a = 1, duration = 420) {
  play(
    el,
    "shake",
    [
      { transform: "translate(0px, 0px) rotate(0deg) scale(1)" },
      { transform: `translate(${-5 * a}px, ${2 * a}px) rotate(${-4 * a}deg) scale(${1 + 0.06 * a})`, offset: 0.14 },
      { transform: `translate(${4 * a}px, ${-2 * a}px) rotate(${3 * a}deg) scale(${1 + 0.03 * a})`, offset: 0.32 },
      { transform: `translate(${-2.5 * a}px, ${1 * a}px) rotate(${-1.5 * a}deg) scale(1)`, offset: 0.52 },
      { transform: `translate(${1.5 * a}px, 0px) rotate(${0.6 * a}deg) scale(1)`, offset: 0.74 },
      { transform: "translate(0px, 0px) rotate(0deg) scale(1)" },
    ],
    { duration, composite: "add" },
  )
}

/** The impact frame: two frames of inverted colour, like a sakuga hit. */
function flash(el) {
  play(el, "flash", [{ filter: "invert(1) grayscale(1)" }, { filter: "invert(1) grayscale(1)", offset: 0.55 }, { filter: "invert(0) grayscale(0)" }], {
    duration: 140,
    easing: "linear",
  })
}

function squash(el, k = 1, duration = 380) {
  play(
    el,
    "squash",
    [
      { transform: "scale(1, 1)" },
      { transform: `scale(${1 + 0.22 * k}, ${1 - 0.14 * k})`, offset: 0.25 },
      { transform: `scale(${1 - 0.08 * k}, ${1 + 0.1 * k})`, offset: 0.55 },
      { transform: `scale(${1 + 0.03 * k}, ${1 - 0.02 * k})`, offset: 0.8 },
      { transform: "scale(1, 1)" },
    ],
    { duration, composite: "add" },
  )
}

/* ---------- Shapes ---------- */

function makeStar(spikes, jag) {
  const pts = []
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * TAU + rand(-0.06, 0.06)
    const r = i % 2 === 0 ? rand(1 - jag, 1 + jag * 0.6) : rand(0.45, 0.58)
    pts.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  return pts
}

function starPath(c, pts, x, y, r, sx, rot) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.scale(r * sx, r)
  c.beginPath()
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)))
  c.closePath()
  c.restore()
}

/** See-through burst: soft periwinkle wash, crisp outline, white core. */
function drawBurst(c, b, t) {
  const grow = easeOutBack(clamp01(t / 0.14))
  const fade = clamp01((t - 0.2) / 0.28)
  if (fade >= 1 || grow <= 0) return
  const r = b.R * grow * (1 - fade * 0.18)
  const rot = b.spin * t
  c.globalAlpha = 1 - fade
  starPath(c, b.star, b.x, b.y, r, b.sx, rot)
  c.fillStyle = C.periSoft
  c.fill()
  c.lineWidth = 2.2
  c.strokeStyle = C.line
  c.stroke()
  starPath(c, b.core, b.x, b.y, r * 0.58, b.sx, -rot * 1.5)
  c.fillStyle = C.white
  c.fill()
  c.lineWidth = 1.8
  c.stroke()
  c.globalAlpha = 1
}

function drawFiveStar(c, x, y, s, rot, alpha) {
  if (s < 0.6) return
  c.save()
  c.globalAlpha = alpha
  c.translate(x, y)
  c.rotate(rot)
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2
    const r = i % 2 ? s * 0.45 : s
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.fillStyle = C.gold
  c.fill()
  c.lineWidth = 1.6
  c.strokeStyle = C.line
  c.stroke()
  c.restore()
}

/** A short streak that shoots out from r0 and retracts: the basic "tick". */
function tick(x, y, a, r0, len, width, color, delay = 0, life = 0.26) {
  return { x, y, a, r0, len, width, color, t: -delay, life }
}
function stepTick(k, dt) {
  k.t += dt
}
function renderTick(c, k) {
  if (k.t < 0 || k.t > k.life) return
  const q = k.t / k.life
  const head = k.r0 + k.len * easeOut(clamp01(q / 0.5))
  const tail = k.r0 + k.len * easeOut(clamp01((q - 0.3) / 0.7))
  drawStreak(c, k.x, k.y, k.a, tail, head, k.width, k.color)
}

function sparkle(x, y, s, delay = 0) {
  return { x, y, s, t: -delay, life: 0.34 }
}
function renderSparkle(c, sp) {
  if (sp.t < 0 || sp.t > sp.life) return
  drawSpark(c, sp.x, sp.y, sp.s * Math.sin((sp.t / sp.life) * Math.PI))
}

/** Bundle particle lists into one effect. */
function burstEffect({ el, fixed, life, burst, back = [], front = [], ticks = [], sparks = [], shards = [], extraFront, extraStep }) {
  return spawn({
    life,
    fixed,
    step(dt) {
      for (const p of back) stepPuff(p, dt)
      for (const p of front) stepPuff(p, dt)
      for (const k of ticks) stepTick(k, dt)
      for (const s of sparks) s.t += dt
      for (const s of shards) stepShard(s, dt)
      extraStep?.(dt)
    },
    back(c, t) {
      if (burst) drawBurst(c, burst, t)
      for (const p of back) renderPuff(c, p)
    },
    hole: el ? (c) => cutOut(c, el) : undefined,
    front(c, t, e) {
      for (const k of ticks) renderTick(c, k)
      for (const p of front) renderPuff(c, p)
      for (const s of shards) renderShard(c, s)
      for (const s of sparks) renderSparkle(c, s)
      extraFront?.(c, t, e)
    },
  })
}

/* ---------- Buttons ---------- */

export function impact(el) {
  const s = liveShape(el)
  if (!s) return
  const { cx, cy } = s
  const w = s.rect.width
  const h = s.rect.height
  const k = clamp(w / 220, 0.75, 1.15)
  const R = Math.min(116, window.innerWidth * 0.34, Math.max(w * 0.46, h * 1.45))

  const back = []
  const n = lowEnd ? 4 : 6
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? -1 : 1
    const room = side < 0 ? cx : window.innerWidth - cx
    const tight = room < R * 1.25 // full-width buttons on phones: billow up/down instead
    const a = tight
      ? Math.atan2((i % 4 < 2 ? -1 : 1) * rand(0.8, 1.3), side * rand(0.35, 0.7))
      : (side < 0 ? Math.PI : 0) + rand(-0.5, 0.5)
    const speed = rand(170, 300) * k
    back.push(
      puff({
        x: cx + side * Math.min(w * rand(0.3, 0.44), R * 0.85),
        y: cy + rand(-h * 0.3, h * 0.3),
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed * 0.6,
        size: rand(20, 30) * k,
        life: rand(0.6, 0.85),
        delay: rand(0, 0.05),
      }),
    )
  }

  const shards = []
  for (let i = 0, m = lowEnd ? 4 : 7; i < m; i++) {
    const a = (i / m) * TAU + rand(-0.4, 0.4)
    shards.push(shard({ x: cx + rand(-w * 0.2, w * 0.2), y: cy, a, speed: rand(380, 660) * k, size: rand(6, 11) * k, life: rand(0.5, 0.8), delay: rand(0, 0.04) }))
  }

  const sx = w > h * 2 ? 1.2 : 1
  const ticks = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rand(-0.35, 0.35)
    ticks.push(tick(cx, cy, a, R * rand(0.6, 0.85) * (Math.abs(Math.cos(a)) * (sx - 1) + 1), rand(50, 95) * k, rand(2.6, 4.2) * k, i % 3 === 0 ? C.peri : C.pink, rand(0, 0.06), rand(0.22, 0.3)))
  }

  const sparks = []
  for (let i = 0; i < 3; i++) {
    const a = rand(0, TAU)
    sparks.push(sparkle(cx + Math.cos(a) * R * 1.05 * sx, cy + Math.sin(a) * R * 0.75, rand(6, 9) * k, rand(0.05, 0.22)))
  }

  burstEffect({
    el,
    fixed: isFixed(el),
    life: 1,
    burst: { x: cx, y: cy, R, sx, spin: rand(-0.3, 0.3), star: makeStar(16, 0.32), core: makeStar(11, 0.25) },
    back,
    ticks,
    sparks,
    shards,
  })
  flash(el)
  shake(el, 1)
}

export function accent(el) {
  const s = liveShape(el)
  if (!s) return
  const { left, top, right, bottom, width } = s.rect
  const k = clamp(width / 200, 0.7, 1)
  const ticks = []
  for (const [x, y, sxn, syn] of [
    [left, top, -1, -1],
    [right, top, 1, -1],
    [left, bottom, -1, 1],
    [right, bottom, 1, 1],
  ]) {
    const base = Math.atan2(syn, sxn)
    ;[-0.5, 0, 0.5].forEach((off, j) => {
      ticks.push(tick(x, y, base + off, 5, (j === 1 ? 14 : 9) * k, 1.8, j === 1 ? C.pink : C.line, 0.01 * j, 0.28))
    })
  }
  const back = [-1, 1].map((side) =>
    puff({
      x: side < 0 ? left + 6 : right - 6,
      y: bottom - 4,
      vx: side * rand(70, 120),
      vy: rand(-20, 0),
      size: rand(11, 15) * k,
      life: rand(0.45, 0.55),
      rise: 18,
    }),
  )
  burstEffect({ el, fixed: isFixed(el), life: 0.6, back, ticks })
  shake(el, 0.5, 340)
}

export function mini(el) {
  const s = liveShape(el)
  if (!s) return
  const { cx, cy } = s
  const size = Math.max(s.rect.width, s.rect.height)
  const R = clamp(size * 0.95, 22, 46)
  const ticks = []
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rand(-0.3, 0.3) - Math.PI / 2
    ticks.push(tick(cx, cy, a, R * 0.75, rand(10, 16), 2.2, i % 2 ? C.line : C.pink, rand(0, 0.04), 0.24))
  }
  const back = [-1, 1].map((side) =>
    puff({ x: cx + side * size * 0.4, y: cy + rand(-4, 4), vx: side * rand(60, 110), vy: rand(-30, 10), size: rand(9, 12), life: 0.5, rise: 20 }),
  )
  burstEffect({
    el,
    fixed: isFixed(el),
    life: 0.6,
    burst: { x: cx, y: cy, R, sx: 1, spin: rand(-0.4, 0.4), star: makeStar(11, 0.3), core: makeStar(8, 0.22) },
    back,
    ticks,
  })
  shake(el, 0.6, 340)
}

/* ---------- Selection controls ---------- */

/** Checkbox ticked: a crescent slash cuts through the box. */
export function slash(el) {
  const s = liveShape(el)
  if (!s) return
  const { cx, cy } = s
  const b = Math.max(s.rect.width, s.rect.height, 22)
  const th = -0.62
  const dir = [Math.cos(th), Math.sin(th)]
  const nrm = [-dir[1], dir[0]]
  const L = b * 4.6
  const sag = b * 0.5
  const thick = b * 0.46

  const point = (u, off) => {
    const along = (u - 0.5) * L
    const bulge = -sag * (1 - (2 * u - 1) ** 2) + off
    return [cx + dir[0] * along + nrm[0] * bulge, cy + dir[1] * along + nrm[1] * bulge]
  }
  const crescent = (c, u0, u1, w, fill) => {
    if (u1 - u0 < 0.01) return
    const N = 18
    c.beginPath()
    for (let i = 0; i <= N; i++) {
      const u = u0 + ((u1 - u0) * i) / N
      const [x, y] = point(u, -(Math.sin(Math.PI * u) ** 0.8) * w)
      if (i) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
    for (let i = N; i >= 0; i--) {
      const u = u0 + ((u1 - u0) * i) / N
      const [x, y] = point(u, Math.sin(Math.PI * u) * w * 0.12)
      c.lineTo(x, y)
    }
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }

  const lines = [-1, 0, 1].map((j) => ({ off: j * b * 0.32, len: rand(b * 1.4, b * 2.2), d: rand(0, 0.05) }))
  const shards = []
  for (let i = 0; i < 3; i++) {
    shards.push(shard({ x: cx + dir[0] * b * 0.6, y: cy + dir[1] * b * 0.6, a: th + rand(-0.7, 0.5), speed: rand(220, 360), size: rand(4, 6.5), life: rand(0.45, 0.6), lift: 60 }))
  }

  burstEffect({
    el: null,
    fixed: isFixed(el),
    life: 0.62,
    shards,
    extraFront(c, t) {
      const head = easeOut(clamp01(t / 0.09))
      const tail = easeOut(clamp01((t - 0.1) / 0.22))
      const fade = 1 - clamp01((t - 0.14) / 0.2)
      if (fade > 0) {
        crescent(c, tail, head, thick * fade, C.periSoft)
        c.lineWidth = 1.4
        c.strokeStyle = C.line
        c.stroke()
        crescent(c, tail, head, thick * 0.45 * fade, C.pink)
      }
      // speed lines trailing behind the stroke (lower-left)
      for (const ln of lines) {
        const q = clamp01((t - ln.d) / 0.3)
        if (q <= 0 || q >= 1) continue
        const start = -b * 1.2 - ln.len * easeOut(q)
        const x0 = cx + dir[0] * start + nrm[0] * ln.off
        const y0 = cy + dir[1] * start + nrm[1] * ln.off
        c.globalAlpha = 1 - q
        drawStreak(c, x0, y0, th, 0, ln.len * (1 - q * 0.6), 1.8, C.line)
        c.globalAlpha = 1
      }
    },
  })
  squash(el, 1.1, 360)
}

/** Light "un-tick": a single small puff. */
export function poof(el, size = 10) {
  const s = liveShape(el)
  if (!s) return
  const back = [puff({ x: s.cx, y: s.cy, vx: rand(-30, 30), vy: -40, size, life: 0.45, rise: 30 })]
  burstEffect({ el, fixed: isFixed(el), life: 0.5, back })
  squash(el, 0.4, 260)
}

/** Selected card / radio: a ring snaps out and stars pop off it. */
export function pop(el, small = false) {
  const s = liveShape(el)
  if (!s) return
  const { cx, cy } = s
  const R = small ? 26 : clamp(Math.max(s.rect.width, s.rect.height) * 0.62, 40, 120)
  const stars = []
  for (let i = 0, n = small ? 5 : lowEnd ? 6 : 8; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.25, 0.25) - Math.PI / 2
    const sp = rand(small ? 160 : 260, small ? 240 : 420)
    stars.push({ x: cx + Math.cos(a) * R * 0.5, y: cy + Math.sin(a) * R * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, rot: rand(0, TAU), vr: rand(-8, 8), s: rand(small ? 4 : 7, small ? 6 : 11), t: -rand(0, 0.05), life: rand(0.5, 0.7) })
  }
  const sparks = small ? [] : [sparkle(cx - R * 0.9, cy - R * 0.6, 8, 0.08), sparkle(cx + R * 0.95, cy - R * 0.3, 7, 0.15)]
  burstEffect({
    el,
    fixed: isFixed(el),
    life: 0.75,
    sparks,
    extraStep(dt) {
      for (const p of stars) {
        p.t += dt
        if (p.t < 0) continue
        const d = Math.pow(0.06, dt)
        p.vx *= d
        p.vy = p.vy * d + 700 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
      }
    },
    extraFront(c, t, e) {
      const q = clamp01(t / 0.32)
      if (q < 1) {
        // the ring rides along if the card lifts or slides as it's selected
        const live = liveShape(el)
        const rx = live ? live.cx - e.dx : cx
        const ry = live ? live.cy - e.dy : cy
        c.globalAlpha = 1 - q
        c.beginPath()
        c.arc(rx, ry, R * (0.45 + easeOut(q) * 0.75), 0, TAU)
        c.lineWidth = 3.5 * (1 - q) + 0.5
        c.strokeStyle = C.line
        c.stroke()
        c.globalAlpha = 1
      }
      for (const p of stars) {
        if (p.t < 0 || p.t > p.life) continue
        const u = p.t / p.life
        drawFiveStar(c, p.x, p.y, p.s * (u < 0.15 ? u / 0.15 : u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1), p.rot, 1)
      }
    },
  })
  squash(el, small ? 0.8 : 0.45, 420)
}

/** Switch: the thumb smears across like a drawn in-between, then lands in dust. */
export function smear(sw, startX) {
  const thumb = sw.querySelector("[data-slot=switch-thumb]") || sw.firstElementChild
  if (!thumb) return
  const r0 = thumb.getBoundingClientRect()
  const ty = r0.top + r0.height / 2
  const tr = r0.height / 2
  let cur = startX
  let landed = 0
  const front = []
  const ticks = []
  const fixed = isFixed(sw)
  spawn({
    life: 0.7,
    fixed,
    step(dt, t, e) {
      const r = thumb.isConnected ? thumb.getBoundingClientRect() : null
      if (r) cur = r.left + r.width / 2 - e.dx
      for (const p of front) stepPuff(p, dt)
      for (const k of ticks) stepTick(k, dt)
      if (!landed && t > 0.17) {
        landed = t
        const dirS = Math.sign(cur - startX) || 1
        const x = cur + dirS * tr
        for (let i = 0; i < 2; i++) front.push(puff({ x, y: ty + rand(-3, 3), vx: dirS * rand(40, 80), vy: rand(-40, -10), size: rand(7, 9), life: 0.42, rise: 20 }))
        for (const off of [-0.6, 0, 0.6]) ticks.push(tick(x, ty, (dirS > 0 ? 0 : Math.PI) + off, tr * 0.6, 7, 1.6, off ? C.line : C.pink, 0, 0.22))
      }
    },
    front(c, t) {
      const x = cur
      const y = ty
      const dirS = Math.sign(x - startX) || 1
      // comet smear between where the thumb was and where it is
      const fade = 1 - clamp01((t - 0.12) / 0.16)
      const tail = startX + (x - startX) * clamp01(t / 0.3) ** 0.5 * 0.25
      if (fade > 0 && Math.abs(x - tail) > 2) {
        c.globalAlpha = fade
        for (const j of [-0.55, 0, 0.55]) {
          drawStreak(c, tail - dirS * 6, y + j * tr, dirS > 0 ? 0 : Math.PI, 0, Math.abs(x - tail), j ? 1.2 : 1.6, C.line)
        }
        c.beginPath()
        c.ellipse((x + tail) / 2, y, Math.abs(x - tail) / 2 + tr * 0.6, tr * 0.75, 0, 0, TAU)
        c.fillStyle = C.periSoft
        c.fill()
        c.globalAlpha = 1
      }
      for (const k of ticks) renderTick(c, k)
      for (const p of front) renderPuff(c, p)
    },
  })
}

/** Tab change: the tab drops in and squashes; dust kicks out along the ground. */
export function land(tab, from) {
  const s = liveShape(tab)
  if (!s) return
  const { left, right, bottom, top, height } = s.rect
  const back = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < (lowEnd ? 1 : 2); i++) {
      back.push(puff({ x: side < 0 ? left + 8 : right - 8, y: bottom - 4, vx: side * rand(70, 150), vy: rand(-25, -5), size: rand(10, 14), life: rand(0.45, 0.6), delay: 0.07 + i * 0.03, rise: 14 }))
    }
  }
  const fromRect = from?.getBoundingClientRect()
  const dirS = fromRect ? Math.sign(s.cx - (fromRect.left + fromRect.width / 2)) || 1 : 0
  const ticks = []
  if (dirS) {
    const x = dirS > 0 ? left - 4 : right + 4
    ;[0.25, 0.5, 0.75].forEach((f, j) => {
      ticks.push(tick(x, top + height * f, dirS > 0 ? Math.PI : 0, 2, rand(20, 34), 1.5, j === 1 ? C.pink : C.line, j * 0.02, 0.24))
    })
  }
  burstEffect({ el: tab, fixed: isFixed(tab), life: 0.7, back, ticks })
  play(
    tab,
    "land",
    [
      { transform: "translateY(-7px) scale(1.04, 0.96)" },
      { transform: "translateY(0px) scale(1.08, 0.88)", offset: 0.3 },
      { transform: "translateY(-1px) scale(0.97, 1.04)", offset: 0.6 },
      { transform: "translateY(0px) scale(1, 1)" },
    ],
    { duration: 380, composite: "add" },
  )
}

/* ---------- Fields ---------- */

/**
 * One keystroke: a pink tick fan pops above the caret and a puff of dust is
 * kicked back along the field's bottom edge, so the letters stay readable.
 * Deleting drops a couple of crumbs instead.
 */
export function keyDust(x, top, bottom, deleting, fixed) {
  if (deleting) {
    const shards = [0, 1].map(() => shard({ x: x + rand(-2, 2), y: bottom - 2, a: rand(-2.6, -0.5), speed: rand(60, 110), size: rand(2.5, 4), life: 0.42, lift: 30 }))
    burstEffect({ fixed, life: 0.45, shards })
    return
  }
  const front = []
  for (let i = 0; i < (lowEnd ? 1 : 2); i++) {
    front.push(puff({ x: x - 2 - i * 4, y: bottom + 1, vx: rand(-80, -30), vy: rand(-10, 15), size: rand(6, 8), life: rand(0.36, 0.46), rise: 12, drag: 0.04, delay: i * 0.02 }))
  }
  const ticks = [-0.55, 0, 0.55].map((off, j) => tick(x, top, -Math.PI / 2 + off, 2, j === 1 ? 7 : 5, 1.5, C.pink, 0, 0.2))
  burstEffect({ fixed, life: 0.48, front, ticks })
}

/** Field focus: two speed lines sweep along the bottom edge. */
export function focusSweep(el) {
  const s = liveShape(el)
  if (!s) return
  const { left, width, bottom } = s.rect
  const fixed = isFixed(el)
  const lines = [
    { y: bottom + 5, d: 0, w: 1.8, color: C.line },
    { y: bottom + 10, d: 0.05, w: 1.3, color: C.pink },
  ]
  spawn({
    life: 0.42,
    fixed,
    front(c, t) {
      for (const ln of lines) {
        const q = clamp01((t - ln.d) / 0.32)
        if (q <= 0 || q >= 1) continue
        const head = width * 0.9 * easeOut(clamp01(q / 0.6))
        const tail = width * 0.9 * easeOut(clamp01((q - 0.25) / 0.75))
        drawStreak(c, left + width * 0.05, ln.y, 0, tail, head, ln.w, ln.color)
      }
    },
  })
}

/* ---------- Overlays ---------- */

/**
 * Toast: speed lines smear across it while it travels (an in-between frame),
 * then it lands with a squash and dust bursts off its top corners.
 */
export function toastIn(el) {
  const fixed = isFixed(el)
  let prev = null
  let vy = 0
  let vx = 0
  let settled = 0
  let moved = false
  const front = []
  const ticks = []
  const sparks = []
  const n = lowEnd ? 4 : 6
  const lines = Array.from({ length: n }, (_, i) => ({ f: 0.1 + (0.8 * i) / (n - 1), len: rand(0.55, 1), w: rand(1.8, 2.8), color: i % 3 === 1 ? C.pink : C.line }))
  let smear = 0
  spawn({
    life: 2,
    fixed,
    step(dt, t) {
      const s = liveShape(el)
      if (s) {
        if (prev) {
          vx = vx * 0.5 + ((s.cx - prev.cx) / Math.max(dt, 0.001)) * 0.5
          vy = vy * 0.5 + ((s.cy - prev.cy) / Math.max(dt, 0.001)) * 0.5
        }
        prev = s
      }
      const speed = Math.hypot(vx, vy)
      if (speed > 120) moved = true
      smear = clamp01((speed - 40) / 280)
      if (!settled && prev && ((moved && speed < 30) || t > 0.75)) {
        settled = t
        play(el, "land", [{ transform: "scale(1, 1)" }, { transform: "scale(1.03, 0.92)", offset: 0.3 }, { transform: "scale(0.99, 1.03)", offset: 0.65 }, { transform: "scale(1, 1)" }], { duration: 380, composite: "add" })
        const r = prev.rect
        for (const side of [-1, 1]) {
          const x = side < 0 ? r.left + 10 : r.right - 10
          for (let i = 0; i < (lowEnd ? 2 : 3); i++) {
            front.push(puff({ x: x - side * i * 12, y: r.top + 2, vx: side * rand(70, 170), vy: rand(-110, -40), size: rand(15, 21), life: rand(0.55, 0.7), delay: i * 0.03, rise: 30 }))
          }
        }
        ;[-0.55, 0, 0.55].forEach((off, j) => ticks.push(tick(r.right - 4, r.top + 2, -Math.PI / 4 + off, 6, j === 1 ? 14 : 10, 1.8, j === 1 ? C.pink : C.line, 0.04, 0.28)))
        sparks.push(sparkle(r.left + 22, r.top - 10, 7, 0.06))
      }
      for (const p of front) stepPuff(p, dt)
      for (const k of ticks) stepTick(k, dt)
      for (const sp of sparks) sp.t += dt
    },
    alive() {
      return el.isConnected && (!settled || front.some((p) => p.t < p.life))
    },
    front(c) {
      if (prev && smear > 0.03 && !settled) {
        // smear lines run back along the direction of travel, over the toast itself
        const a = Math.atan2(-vy, -vx)
        const r = prev.rect
        const vertical = Math.abs(Math.sin(a)) > Math.abs(Math.cos(a))
        c.globalAlpha = smear
        for (const ln of lines) {
          const x = vertical ? r.left + r.width * ln.f : Math.cos(a) > 0 ? r.left + 6 : r.right - 6
          const y = vertical ? (Math.sin(a) > 0 ? r.top + 6 : r.bottom - 6) : r.top + r.height * ln.f
          drawStreak(c, x, y, a, 0, (vertical ? r.height : r.width) * ln.len, ln.w, ln.color)
        }
        c.globalAlpha = 1
      }
      for (const k of ticks) renderTick(c, k)
      for (const p of front) renderPuff(c, p)
      for (const sp of sparks) renderSparkle(c, sp)
    },
  })
}

/** Tooltip: springs out of its trigger like a speech bubble, with emphasis ticks. */
export function tipPop(el) {
  const s = liveShape(el)
  if (!s) return
  const { right, top, left, bottom } = s.rect
  const side = el.getAttribute("data-side") || el.parentElement?.getAttribute("data-side") || "top"
  const ticks = [-0.55, 0, 0.55].map((off, j) => tick(right - 2, top + 2, -Math.PI / 4 + off, 4, j === 1 ? 11 : 8, 1.7, j === 1 ? C.pink : C.line, 0.05 + j * 0.015, 0.26))
  const ax = (left + right) / 2
  const ay = side === "bottom" ? top : bottom
  const back = [-1, 1].map((d) => puff({ x: ax + d * 6, y: ay, vx: d * rand(40, 70), vy: side === "bottom" ? -10 : 10, size: rand(7, 9), life: 0.38, rise: 10 }))
  burstEffect({ el, fixed: isFixed(el), life: 0.45, back, ticks })
  play(
    el,
    "spring",
    [
      { transform: "scale(0.55)" },
      { transform: "scale(1.1)", offset: 0.5 },
      { transform: "scale(0.96)", offset: 0.78 },
      { transform: "scale(1)" },
    ],
    { duration: 360, composite: "add" },
  )
}

/* ---------- Slider ---------- */

/** Smoke left behind a dragged thumb (call on each pointer move). */
export function trailPuff(x, y, dirS, fixed) {
  const back = [puff({ x: x - dirS * 8, y: y + rand(-3, 3), vx: -dirS * rand(30, 70), vy: rand(-25, -5), size: rand(8, 11), life: rand(0.38, 0.5), rise: 22 })]
  burstEffect({ fixed, life: 0.5, back })
}

/** Thumb flung and released: a burst of dust and streaks in the travel direction. */
export function fling(x, y, dirS, fixed) {
  const back = []
  for (let i = 0; i < (lowEnd ? 2 : 4); i++) {
    back.push(puff({ x: x + dirS * 6, y: y + rand(-4, 4), vx: dirS * rand(90, 190), vy: rand(-50, 10), size: rand(9, 13), life: rand(0.45, 0.6), delay: i * 0.02, rise: 20 }))
  }
  const ticks = [-0.5, 0, 0.5].map((off, j) => tick(x, y, (dirS > 0 ? 0 : Math.PI) + off, 12, j === 1 ? 18 : 12, 1.8, j === 1 ? C.pink : C.line, 0, 0.24))
  burstEffect({ fixed, life: 0.62, back, ticks })
}

/* ---------- Progress ---------- */

/** Fill the bar in surges while a small storm cloud rides its leading edge. */
export function ride(indicator) {
  const target = indicator.getBoundingClientRect().width
  if (target < 8) return
  const anim = play(
    indicator,
    "ride",
    [
      { width: "0px" },
      { width: `${target * 0.42}px`, offset: 0.32 },
      { width: `${target * 0.48}px`, offset: 0.46 },
      { width: `${target * 0.86}px`, offset: 0.78 },
      { width: `${target}px` },
    ],
    { duration: 1500, easing: "cubic-bezier(.3,.7,.4,1)" },
  )
  if (!anim) return
  const fixed = isFixed(indicator)
  const trail = []
  let lastPuff = 0
  let done = 0
  const finale = []
  const sparks = []
  const cloud = { blobs: null }
  spawn({
    life: 3,
    fixed,
    alive: () => indicator.isConnected && (!done || finale.some((p) => p.t < p.life) || trail.some((p) => p.t < p.life)),
    step(dt, t, e) {
      const r = indicator.getBoundingClientRect()
      // live viewport position -> this effect's (scroll-anchored) frame
      cloud.x = r.right - e.dx
      cloud.y = r.top + r.height / 2 - e.dy
      cloud.h = r.height
      const running = anim.playState === "running"
      if (running && t - lastPuff > 0.07) {
        lastPuff = t
        trail.push(puff({ x: cloud.x - 4, y: cloud.y - r.height * 0.2, vx: rand(-60, -20), vy: rand(-30, -8), size: rand(6, 9), life: rand(0.4, 0.55), rise: 18 }))
      }
      if (!running && !done) {
        done = t
        for (let i = 0; i < 3; i++) finale.push(puff({ x: cloud.x, y: cloud.y, vx: rand(-30, 70), vy: rand(-70, -20), size: rand(9, 12), life: 0.55, delay: i * 0.03, rise: 25 }))
        sparks.push(sparkle(cloud.x + 10, cloud.y - 14, 7, 0.04))
      }
      for (const p of trail) stepPuff(p, dt)
      for (const p of finale) stepPuff(p, dt)
      for (const s of sparks) s.t += dt
    },
    front(c, t) {
      for (const p of trail) renderPuff(c, p)
      if (!done && cloud.x != null) {
        if (!cloud.blobs) cloud.blobs = [[0, 0, 0.62], [-0.55, 0.12, 0.45], [0.5, 0.15, 0.42], [0.05, -0.38, 0.4]]
        const bob = Math.sin(t * 18) * 1.5
        drawCloudInline(c, cloud.x, cloud.y - cloud.h * 0.55 + bob, cloud.h * 1.25, cloud.blobs)
      }
      for (const p of finale) renderPuff(c, p)
      for (const s of sparks) renderSparkle(c, s)
    },
  })
}

function drawCloudInline(c, x, y, s, blobs) {
  c.fillStyle = C.line
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(x + bx * s, y + by * s, br * s + 1.8, 0, TAU)
    c.fill()
  }
  c.fillStyle = C.white
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(x + bx * s, y + by * s, br * s, 0, TAU)
    c.fill()
  }
  c.fillStyle = C.shade
  for (const [bx, by, br] of blobs) {
    c.beginPath()
    c.arc(x + bx * s + br * s * 0.25, y + by * s + br * s * 0.3, br * s * 0.6, 0, TAU)
    c.fill()
  }
}
