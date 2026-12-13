import * as THREE from "three"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"
import { animate } from "animejs"

/**
 * Neobrutalist 3D toy box: toon-shaded answer tiles, bolts and shapes with
 * thick ink outlines and offset block shadows. Pieces fly in as the host
 * section scrolls into view, lean toward the pointer, and spin when clicked.
 *
 * Returns { dispose } — call it on unmount.
 */
export async function createTileScene(container, { reduceMotion = false } = {}) {
  const INK = new THREE.Color("#111111")
  // Below this card width the copy fills the middle, so pieces go in bands.
  const isNarrow = () => container.clientWidth < 960

  // ---------- renderer ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y"
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  camera.position.set(0, 0, 16)

  scene.add(new THREE.AmbientLight(0xffffff, 1.4))
  const key = new THREE.DirectionalLight(0xffffff, 2.4)
  key.position.set(-4, 6, 9)
  scene.add(key)

  // Three-step toon ramp, hard bands like flat print.
  const ramp = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat)
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter
  ramp.generateMipmaps = false
  ramp.needsUpdate = true

  const disposables = [ramp]
  const track = (x) => (disposables.push(x), x)
  const toon = (hex) => track(new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: ramp }))
  const inkMat = track(new THREE.MeshBasicMaterial({ color: INK }))
  const outlineMat = track(new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }))

  // ---------- letter textures ----------
  try {
    await document.fonts.load('900 160px "Archivo Variable"')
  } catch {
    /* fall back to whatever font is available */
  }
  function letterTexture(char) {
    const c = document.createElement("canvas")
    c.width = c.height = 256
    const g = c.getContext("2d")
    g.fillStyle = "#111"
    g.font = '900 165px "Archivo Variable", system-ui, sans-serif'
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText(char, 128, 140)
    const tex = track(new THREE.CanvasTexture(c))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }

  // ---------- pieces ----------
  /** Wrap a geometry with body, ink outline (inverted hull) and block shadow. */
  function brutal(geometry, color, { outline = 1.07, shadow = 0.16 } = {}) {
    track(geometry)
    const g = new THREE.Group()
    const body = new THREE.Mesh(geometry, toon(color))
    const hull = new THREE.Mesh(geometry, outlineMat)
    hull.scale.setScalar(outline)
    const drop = new THREE.Mesh(geometry, inkMat)
    drop.position.set(shadow, -shadow, -shadow * 1.2)
    g.add(drop, hull, body)
    g.userData.body = body
    return g
  }

  const tileGeo = () => new RoundedBoxGeometry(1.5, 1.5, 0.42, 4, 0.2)
  function tile(char, color) {
    const g = brutal(tileGeo(), color)
    const face = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.15, 1.15)),
      track(new THREE.MeshBasicMaterial({ map: letterTexture(char), transparent: true })),
    )
    face.position.z = 0.215
    g.add(face)
    return g
  }

  function bolt(color) {
    const pts = [
      [22.5, 8.5], [12.5, 22], [19.5, 22], [17.5, 31.5], [28, 17.5], [20.8, 17.5],
    ]
    const shape = new THREE.Shape()
    pts.forEach(([x, y], i) => {
      const px = (x - 20) * 0.075
      const py = -(y - 20) * 0.075
      if (i) shape.lineTo(px, py)
      else shape.moveTo(px, py)
    })
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      bevelSegments: 2,
    })
    geo.center()
    return brutal(geo, color, { outline: 1.1 })
  }

  const pyramid = (color) => brutal(new THREE.ConeGeometry(0.85, 1.35, 4, 1), color, { outline: 1.09 })
  const ring = (color) => brutal(new THREE.TorusGeometry(0.55, 0.24, 18, 48), color, { outline: 1.12 })
  const ball = (color) => brutal(new THREE.IcosahedronGeometry(0.62, 1), color, { outline: 1.08 })

  const pieces = [
    tile("A", "#7ccbe0"),
    tile("B", "#dcf55c"),
    tile("C", "#f25454"),
    tile("D", "#8b93ff"),
    bolt("#ffde21"),
    tile("?", "#fff4e6"),
    pyramid("#fff4e6"),
    ring("#f25454"),
    bolt("#ffde21"),
    ball("#7ccbe0"),
  ]

  // Slots in normalised screen space, kept clear of the centred copy.
  const WIDE = [
    [-0.86, 0.58], [-0.6, -0.62], [0.84, 0.6], [0.66, -0.66], [-0.92, -0.02],
    [0.93, 0.02], [-0.36, 0.86], [0.4, -0.9], [0.34, 0.88], [-0.25, -0.9],
  ]
  // Phones: three pieces across the top band, three across the bottom,
  // nudged past the card edge so they read as spilling out of it.
  const NARROW = [
    [-0.78, 0.9], [0.02, 0.97], [0.8, 0.88], [-0.8, -0.92], [0.0, -0.99],
    [0.8, -0.9], [0, 0], [0, 0], [0, 0], [0, 0],
  ]

  const world = new THREE.Group()
  scene.add(world)
  pieces.forEach((p, i) => {
    const seed = Math.sin(i * 91.7) * 0.5 + 0.5
    p.userData.phase = seed * Math.PI * 2
    p.userData.speed = 0.6 + seed * 0.5
    p.userData.depth = -1.2 + seed * 2.2
    p.userData.tilt = new THREE.Euler(-0.35 + seed * 0.7, -0.6 + seed * 1.2, -0.3 + seed * 0.6)
    p.userData.spin = { value: 0 }
    p.userData.hover = 0
    p.userData.rest = new THREE.Vector3()
    p.userData.from = new THREE.Vector3()
    world.add(p)
  })

  let visibleCount = pieces.length
  function layout() {
    const w = container.clientWidth || 1
    const h = container.clientHeight || 1
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 640 ? 1.5 : 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()

    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z
    const halfW = halfH * camera.aspect
    const narrow = isNarrow()
    const slots = narrow ? NARROW : WIDE
    visibleCount = narrow ? 6 : pieces.length
    const scale = THREE.MathUtils.clamp(halfW / 6, 0.55, narrow ? 0.8 : 1.1)

    pieces.forEach((p, i) => {
      p.visible = i < visibleCount
      const [nx, ny] = slots[i]
      // Flatten depth on phones so perspective can't push pieces into the copy.
      const z = narrow ? Math.min(p.userData.depth, 0) - 0.4 : p.userData.depth
      p.userData.rest.set(nx * halfW * 0.98, ny * halfH * 0.9, z)
      // Fly in from further out along the same direction.
      const out = new THREE.Vector2(nx, ny).normalize().multiplyScalar(halfW * 0.9)
      p.userData.from.set(p.userData.rest.x + out.x, p.userData.rest.y + out.y - halfH * 0.6, z)
      p.userData.baseScale = scale * (i % 3 === 0 ? 1.12 : 1)
      p.scale.setScalar(p.userData.baseScale)
    })
  }

  // ---------- input ----------
  const pointer = new THREE.Vector2(0, 0)
  const pointerSmooth = new THREE.Vector2(0, 0)
  const ndc = new THREE.Vector2(-10, -10)
  const raycaster = new THREE.Raycaster()
  let hovered = null

  function onPointerMove(e) {
    const r = container.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    if (e.pointerType === "mouse") pointer.copy(ndc)
  }
  function onPointerLeave() {
    ndc.set(-10, -10)
    pointer.set(0, 0)
  }
  function pick() {
    raycaster.setFromCamera(ndc, camera)
    const bodies = pieces.filter((p) => p.visible).map((p) => p.userData.body)
    const hit = raycaster.intersectObjects(bodies, false)[0]
    return hit ? pieces.find((p) => p.userData.body === hit.object) : null
  }
  function onClick(e) {
    onPointerMove(e)
    const p = pick()
    if (!p) return
    animate(p.userData.spin, {
      value: p.userData.spin.value + Math.PI * 2,
      duration: 1400,
      ease: "outElastic(1, .5)",
    })
  }

  window.addEventListener("pointermove", onPointerMove, { passive: true })
  container.addEventListener("pointerleave", onPointerLeave)
  container.addEventListener("click", onClick)

  // ---------- loop ----------
  const clock = new THREE.Clock()
  let raf = 0
  let running = false
  let entered = reduceMotion ? 1 : 0

  function scrollProgress() {
    const r = container.getBoundingClientRect()
    const vh = window.innerHeight
    return THREE.MathUtils.clamp((vh - r.top) / (vh * 0.85), 0, 1)
  }
  const easeOutBack = (t) => {
    const c1 = 1.4
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  }

  function frame() {
    const t = clock.getElapsedTime()
    const target = reduceMotion ? 1 : scrollProgress()
    entered += (target - entered) * 0.08

    pointerSmooth.lerp(pointer, 0.06)
    world.rotation.y = pointerSmooth.x * 0.18
    world.rotation.x = -pointerSmooth.y * 0.12

    if (!reduceMotion) {
      const h = pick()
      if (h !== hovered) {
        hovered = h
        container.style.cursor = h ? "pointer" : ""
      }
    }

    pieces.forEach((p, i) => {
      if (!p.visible) return
      const u = p.userData
      // stagger the fly-in per piece
      const local = THREE.MathUtils.clamp(entered * 1.6 - i * 0.06, 0, 1)
      const k = easeOutBack(local)
      p.position.lerpVectors(u.from, u.rest, k)
      const bob = reduceMotion ? 0 : Math.sin(t * u.speed + u.phase) * 0.18
      p.position.y += bob
      p.position.x += pointerSmooth.x * p.position.z * -0.25
      p.position.y += pointerSmooth.y * p.position.z * -0.2

      const wobble = reduceMotion ? 0 : Math.sin(t * u.speed * 0.7 + u.phase)
      p.rotation.set(
        u.tilt.x + wobble * 0.18,
        u.tilt.y + wobble * 0.3 + u.spin.value + (1 - k) * 2.5,
        u.tilt.z + (1 - k) * -1.2,
      )
      u.hover += ((hovered === p ? 1 : 0) - u.hover) * 0.15
      p.scale.setScalar(u.baseScale * (1 + u.hover * 0.1))
    })

    renderer.render(scene, camera)
    if (running) raf = requestAnimationFrame(frame)
  }

  function start() {
    if (running || reduceMotion) return
    running = true
    clock.start()
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  layout()
  const ro = new ResizeObserver(() => {
    layout()
    if (!running) frame()
  })
  ro.observe(container)

  const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), {
    rootMargin: "100px",
  })
  io.observe(container)
  const onVisibility = () => (document.hidden ? stop() : start())
  document.addEventListener("visibilitychange", onVisibility)

  frame() // first paint, also the only paint under reduced motion

  return {
    dispose() {
      stop()
      io.disconnect()
      ro.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pointermove", onPointerMove)
      container.removeEventListener("pointerleave", onPointerLeave)
      container.removeEventListener("click", onClick)
      disposables.forEach((d) => d.dispose?.())
      renderer.dispose()
      renderer.forceContextLoss?.()
      canvas.remove()
    },
  }
}
