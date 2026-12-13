import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

import { getScrollState, subscribeScroll } from "../parallax/scrollEngine"

/**
 * Full-page 3D backdrop: toon-shaded doodle shapes with ink outlines and
 * block shadows, spread over three depth layers. Every layer scrolls at its
 * own rate (true parallax), spins up when you scroll fast, and the camera
 * leans toward the mouse. Far layers sink into saffron fog so copy on top
 * stays readable.
 *
 * Cost: 6 shape types × 3 instanced meshes = 18 draw calls regardless of
 * count, so adding shapes costs a little CPU per frame and no extra draw calls.
 * Pixel ratio adapts down if frames run slow, and nothing renders while the
 * tab is hidden.
 */
const SAFFRON = { light: "#f3eee4", dark: "#1d1d21" } // page paper, so far shapes fade into the canvas
// Paper bodies with the logo's two colours, volt yellow and rumble red, as accents.
const PALETTE = {
  light: ["#fffdf8", "#fffdf8", "#ffd21a", "#fffdf8", "#ffd21a", "#ef4f4a", "#fffdf8", "#ffd21a"],
  dark: ["#3a3a41", "#3a3a41", "#ffd21a", "#3a3a41", "#ffd21a", "#ef4f4a", "#44444c", "#ffd21a"],
}
const FOV = 38
const CAM_Z = 12
const MARGIN = 0.22 // viewport heights of off-screen runway above and below

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function boltGeometry() {
  const pts = [[22.5, 8.5], [12.5, 22], [19.5, 22], [17.5, 31.5], [28, 17.5], [20.8, 17.5]]
  const shape = new THREE.Shape()
  pts.forEach(([x, y], i) => {
    const px = (x - 20) * 0.058
    const py = -(y - 20) * 0.058
    if (i) shape.lineTo(px, py)
    else shape.moveTo(px, py)
  })
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 })
  g.center()
  return g
}

function plusGeometry() {
  const a = new RoundedBoxGeometry(1.05, 0.34, 0.34, 2, 0.08)
  const b = new RoundedBoxGeometry(0.34, 1.05, 0.34, 2, 0.08)
  const g = mergeGeometries([a, b])
  a.dispose()
  b.dispose()
  return g
}

export function createBackgroundScene(container, { reduceMotion = false, theme = "light" } = {}) {
  const mode = theme === "dark" ? "dark" : "light"
  const coarse = window.matchMedia("(pointer: coarse)").matches
  const compact = () => container.clientWidth < 768

  // ---------- renderer ----------
  const nativeDpr = window.devicePixelRatio || 1
  const renderer = new THREE.WebGLRenderer({
    antialias: nativeDpr < 2,
    alpha: true,
    stencil: false,
    powerPreference: "high-performance",
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x000000, 0)
  const maxDpr = Math.min(nativeDpr, compact() ? 1.5 : 1.75)
  const minDpr = Math.min(1, maxDpr)
  let dpr = maxDpr
  renderer.setPixelRatio(dpr)
  const canvas = renderer.domElement
  canvas.style.cssText = "display:block;width:100%;height:100%"
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  // Fog fades mid and far layers toward the page colour so copy stays legible.
  // Starts past the mid layer and never fully swallows the far one, so every shape stays visible.
  scene.fog = new THREE.Fog(new THREE.Color(SAFFRON[mode]), CAM_Z + 6, CAM_Z + 34)
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  camera.position.z = CAM_Z
  scene.add(new THREE.AmbientLight(0xffffff, 1.35))
  const sun = new THREE.DirectionalLight(0xffffff, 2.3)
  sun.position.set(-5, 7, 10)
  scene.add(sun)

  const ramp = new THREE.DataTexture(new Uint8Array([105, 185, 255]), 3, 1, THREE.RedFormat)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.generateMipmaps = false
  ramp.needsUpdate = true

  const bodyMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp })
  const hullMat = new THREE.MeshBasicMaterial({ color: mode === "dark" ? 0x000000 : 0x111111, side: THREE.BackSide })
  const dropMat = new THREE.MeshBasicMaterial({ color: mode === "dark" ? 0x000000 : 0x111111 })

  const geometries = [
    new RoundedBoxGeometry(0.95, 0.95, 0.95, 3, 0.16),
    new THREE.ConeGeometry(0.68, 1.05, 4, 1),
    new THREE.TorusGeometry(0.48, 0.19, 12, 36),
    new THREE.IcosahedronGeometry(0.58, 1),
    plusGeometry(),
    boltGeometry(),
  ]
  const HULL = [1.08, 1.1, 1.13, 1.08, 1.12, 1.12]

  // ---------- instances ----------
  const rand = rng(7)
  const small = compact()
  const total = small ? 16 : 34
  const specs = []
  for (let i = 0; i < total; i++) {
    // far, mid, near. Phones get far and mid only, with mid shapes kept to the
    // edges so nothing crosses the copy.
    const r = i / total
    const layer = small ? (r < 0.55 ? 0 : 1) : r < 0.4 ? 0 : r < 0.82 ? 1 : 2
    const z = layer === 0 ? -15 + rand() * 6 : layer === 1 ? -8 + rand() * 5 : -1.5 + rand() * 3.5
    // alternate sides so both edges get an even share
    const side = i % 2 ? -1 : 1
    // k places the shape between the copy column's edge and just past the
    // screen edge; the column width is worked out per screen size in layout().
    const k = layer === 0 ? rand() : 0.15 + rand() * 0.85
    specs.push({
      type: i % geometries.length,
      z,
      side,
      k,
      v0: rand(),
      f: 0.08 + ((z + 16) / 19.5) * 0.72, // scroll rate vs. content
      size: (0.7 + rand() * 0.5) * (layer === 2 ? 0.72 : layer === 1 ? 0.88 : 1.1) ,
      color: new THREE.Color(PALETTE[mode][Math.floor(rand() * PALETTE[mode].length)]),
      rot: new THREE.Vector3(rand() * 6.28, rand() * 6.28, rand() * 6.28),
      spinAxis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: 0.15 + rand() * 0.35,
      boost: 0,
      phase: rand() * 6.28,
      bob: 0.5 + rand() * 0.6,
    })
  }

  const groups = geometries.map((geo, t) => {
    const mine = specs.filter((s) => s.type === t)
    const make = (mat) => {
      const m = new THREE.InstancedMesh(geo, mat, mine.length)
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    const drop = make(dropMat)
    const hull = make(hullMat)
    const body = make(bodyMat)
    mine.forEach((s, i) => body.setColorAt(i, s.color))
    body.instanceColor.needsUpdate = true
    return { mine, body, hull, drop, hullScale: HULL[t] }
  })

  // ---------- input ----------
  const pointer = new THREE.Vector2()
  const look = new THREE.Vector2()
  function onPointerMove(e) {
    if (e.pointerType !== "mouse") return
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
  }
  if (!coarse) window.addEventListener("pointermove", onPointerMove, { passive: true })
  const unsubScroll = subscribeScroll(() => {})

  // ---------- frame ----------
  const dummy = new THREE.Object3D()
  const q = new THREE.Quaternion()
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
  const span = 1 + MARGIN * 2
  let width = 1
  let height = 1
  // Screen-relative safe column for copy, and a size scale for narrow screens.
  let innerU = 0.55
  let sizeScale = 1
  let t = 0
  let lastNow = 0
  let raf = 0
  let running = false
  let camKick = 0
  let sampleMs = 0
  let samples = 0

  function layout() {
    const w = container.clientWidth || 1
    const h = container.clientHeight || 1
    if (Math.abs(w - width) < 1 && Math.abs(h - height) < 1) return false
    width = w
    height = h
    // The hero copy is ~700px wide at most, so shapes start just outside it.
    // Phones and tablets have copy edge to edge, so shapes only peek in there.
    innerU = Math.min(0.86, 350 / (w / 2))
    sizeScale = Math.max(0.55, Math.min(1, w / 1200))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    return true
  }

  function frame(now) {
    const dtMs = lastNow ? Math.min(100, now - lastNow) : 16.7
    lastNow = now
    const dt = dtMs / 1000
    t += reduceMotion ? 0 : dt

    const s = getScrollState()
    const scroll = reduceMotion ? 0 : s.smooth
    const vel = reduceMotion ? 0 : s.vel
    const vh = height
    const speedUp = Math.min(Math.abs(vel) * 0.06, 4)

    // camera: pointer lean, gentle idle drift, elastic kick on fast scroll
    look.lerp(pointer, 1 - Math.pow(0.05, dt))
    camKick += (Math.max(-0.7, Math.min(0.7, -vel * 0.012)) - camKick) * Math.min(1, dt * 6)
    camera.position.x = look.x * 0.9 + (reduceMotion ? 0 : Math.sin(t * 0.13) * 0.35)
    camera.position.y = look.y * 0.55 + camKick
    camera.lookAt(0, camKick * 0.5, -6)

    for (const g of groups) {
      g.mine.forEach((sp, i) => {
        const hH = tanHalf * (CAM_Z - sp.z)
        const hW = hH * camera.aspect
        let p = (sp.v0 + (scroll * sp.f) / vh / span) % 1
        if (p < 0) p += 1
        const y = (-0.5 - MARGIN + p * span) * 2 * hH + Math.sin(t * sp.bob + sp.phase) * 0.14
        const size = sp.size * sizeScale
        const x = sp.side * ((innerU + sp.k * (1.1 - innerU)) * hW + size * 0.5)

        sp.boost += speedUp * dt
        const a = t * sp.spin + sp.boost
        q.setFromAxisAngle(sp.spinAxis, a)
        dummy.position.set(x, y, sp.z)
        dummy.rotation.set(sp.rot.x, sp.rot.y, sp.rot.z)
        dummy.quaternion.premultiply(q)

        dummy.scale.setScalar(size)
        dummy.updateMatrix()
        g.body.setMatrixAt(i, dummy.matrix)
        dummy.scale.setScalar(size * g.hullScale)
        dummy.updateMatrix()
        g.hull.setMatrixAt(i, dummy.matrix)
        dummy.position.set(x + 0.11 * size, y - 0.11 * size, sp.z - 0.12)
        dummy.scale.setScalar(size)
        dummy.updateMatrix()
        g.drop.setMatrixAt(i, dummy.matrix)
      })
      g.body.instanceMatrix.needsUpdate = true
      g.hull.instanceMatrix.needsUpdate = true
      g.drop.instanceMatrix.needsUpdate = true
    }

    renderer.render(scene, camera)

    // Adaptive resolution: if the last ~45 frames averaged under ~42 fps,
    // render fewer pixels.
    if (running) {
      sampleMs += dtMs
      if (++samples === 45) {
        if (sampleMs / samples > 24 && dpr > minDpr) {
          dpr = Math.max(minDpr, dpr - 0.25)
          renderer.setPixelRatio(dpr)
          width = height = 0
          layout()
        }
        sampleMs = 0
        samples = 0
      }
      raf = requestAnimationFrame(frame)
    }
  }

  function start() {
    if (running || reduceMotion || document.hidden) return
    running = true
    lastNow = 0
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  layout()
  const ro = new ResizeObserver(() => {
    if (layout() && !running) frame(performance.now())
  })
  ro.observe(container)
  const onVisibility = () => (document.hidden ? stop() : start())
  document.addEventListener("visibilitychange", onVisibility)
  const onLost = (e) => {
    e.preventDefault()
    stop()
  }
  canvas.addEventListener("webglcontextlost", onLost)

  frame(performance.now())
  start()

  return {
    dispose() {
      stop()
      ro.disconnect()
      unsubScroll()
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pointermove", onPointerMove)
      canvas.removeEventListener("webglcontextlost", onLost)
      groups.forEach((g) => [g.body, g.hull, g.drop].forEach((m) => m.dispose()))
      geometries.forEach((g) => g.dispose())
      ;[bodyMat, hullMat, dropMat, ramp].forEach((x) => x.dispose())
      renderer.dispose()
      canvas.remove()
    },
  }
}
