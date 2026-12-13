/**
 * App-wide VFX: one set of delegated listeners decides which effect each
 * control gets, so every page (and every future page) is covered with no
 * per-component wiring. Opt out with data-no-vfx on an element or ancestor;
 * force a style with data-vfx="impact" | "accent" | "mini".
 */
import { disposeLayer, isFixed, resizeLayer } from "./engine"
import { accent, fling, focusSweep, impact, keyDust, land, mini, pop, poof, ride, slash, smear, tipPop, toastIn, trailPuff } from "./effects"

const PRESSABLE =
  "button, a[data-slot='button'], [role='button'], [role='tab'], [role='checkbox'], [role='switch'], [role='radio'], [data-vfx]"
const TEXT_TYPES = new Set(["text", "email", "password", "search", "tel", "url", "number", ""])

function isDisabled(el) {
  return (
    el.matches(":disabled") ||
    el.getAttribute("aria-disabled") === "true" ||
    el.hasAttribute("data-disabled") ||
    el.closest("[data-no-vfx]") !== null
  )
}

/** Primary (saturated or dark fill) buttons get the big hit; light/ghost ones the accent pop. */
function isLightFill(el) {
  const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)
  if (!m) return true
  const [r, g, b, a = 1] = m.map(Number)
  if (a < 0.15) return true
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return Math.max(r, g, b) - Math.min(r, g, b) < 60 && lum > 0.6
}

const STATEFUL = new Set(["switch", "checkbox", "radio", "tab", "toggle"])

function kindOf(el) {
  const role = el.getAttribute("role")
  if (role === "switch") return "switch"
  if (role === "checkbox") return "checkbox"
  if (role === "radio") return "radio"
  if (role === "tab") return "tab"
  const forced = el.dataset.vfx
  if (forced === "impact" || forced === "accent" || forced === "mini") return forced
  const r = el.getBoundingClientRect()
  if (el.hasAttribute("aria-pressed") && r.width >= 80) return "toggle"
  if (r.width < 56 && r.height < 44) return "mini"
  if (el.matches("[data-slot='accordion-trigger']")) return "accent"
  return isLightFill(el) ? "accent" : "impact"
}

const checked = (el) => el.getAttribute("aria-checked") === "true" || el.hasAttribute("data-checked")

export function startVfx() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {}

  /* ----- presses ----- */
  let lastPointer = { el: null, at: 0 }
  let tabBefore = null

  function press(el) {
    const k = kindOf(el)
    // Primary presses get the same restrained corner marks as the rest; the
    // full starburst stays available to data-vfx="impact" only.
    if (k === "impact" && el.dataset.vfx === "impact") impact(el)
    else if (k === "impact" || k === "accent") accent(el)
    else mini(el)
  }

  // State controls fire once their new state has rendered.
  function afterChange(el, kind, before) {
    requestAnimationFrame(() => {
      if (kind === "checkbox") return checked(el) ? slash(el) : poof(el, 9)
      if (kind === "radio") return checked(el) && pop(el, true)
      if (kind === "toggle") return el.getAttribute("aria-pressed") === "true" ? pop(el) : poof(el, 14)
      if (kind === "tab") {
        if (el.getAttribute("aria-selected") === "true" && before !== el) land(el, before)
        else mini(el)
      }
    })
  }

  const onPointerDown = (e) => {
    if (e.button !== 0) return
    const el = e.target instanceof Element ? e.target.closest(PRESSABLE) : null
    if (!el || isDisabled(el)) return
    if (el.getAttribute("role") === "tab") tabBefore = el.parentElement?.querySelector("[role='tab'][aria-selected='true']") ?? null
    // Mouse/pen buttons react on press; touch waits for the click so scrolling never fires.
    if (e.pointerType === "touch" || STATEFUL.has(kindOf(el))) return
    lastPointer = { el, at: performance.now() }
    press(el)
  }

  const onClick = (e) => {
    const el = e.target instanceof Element ? e.target.closest(PRESSABLE) : null
    if (!el || isDisabled(el)) return
    const kind = kindOf(el)
    if (STATEFUL.has(kind)) {
      if (kind === "switch") {
        const thumb = el.querySelector("[data-slot=switch-thumb]") || el.firstElementChild
        const r = thumb?.getBoundingClientRect()
        if (r) requestAnimationFrame(() => smear(el, r.left + r.width / 2))
        return
      }
      const before = kind === "tab" ? (tabBefore ?? el.parentElement?.querySelector("[role='tab'][aria-selected='true']")) : null
      tabBefore = null
      afterChange(el, kind, before)
      return
    }
    if (lastPointer.el === el && performance.now() - lastPointer.at < 600) return
    press(el)
  }

  /* ----- typing ----- */
  const measure = document.createElement("canvas").getContext("2d")
  let lastKey = 0

  function caretPoint(input) {
    const r = input.getBoundingClientRect()
    const cs = getComputedStyle(input)
    const padL = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth)
    const padR = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth)
    let pos = input.value.length
    try {
      if (input.selectionEnd != null) pos = input.selectionEnd
    } catch {
      /* email/number inputs have no selection API */
    }
    measure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    let text = input.value.slice(0, pos)
    let y = r.top + r.height / 2
    if (input.type === "password") text = "•".repeat(text.length)
    if (input.tagName === "TEXTAREA") {
      const lines = text.split("\n")
      text = lines.at(-1)
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4
      y = Math.min(r.bottom - lh / 2, r.top + parseFloat(cs.paddingTop) + lh * (lines.length - 0.5) - input.scrollTop)
    }
    const ls = parseFloat(cs.letterSpacing) || 0
    const x = r.left + padL + measure.measureText(text).width + ls * text.length - input.scrollLeft
    const fs = parseFloat(cs.fontSize) || 16
    return { x: Math.min(Math.max(x, r.left + padL), r.right - padR), top: y - fs * 0.7, bottom: Math.min(r.bottom, y + fs * 1.6) }
  }

  const onInput = (e) => {
    const input = e.target
    if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) return
    if (input.tagName === "INPUT" && !TEXT_TYPES.has(input.type)) return
    if (input.readOnly || input.closest("[data-no-vfx]")) return
    const now = performance.now()
    if (now - lastKey < 35) return
    lastKey = now
    const deleting = typeof e.inputType === "string" && e.inputType.startsWith("delete")
    const fixed = isFixed(input)
    // OTP-style inputs: the real input is invisible; the dust goes on the slot that changed.
    const slots = input.parentElement?.parentElement?.querySelectorAll("[data-slot='input-otp-slot']")
    if (slots?.length) {
      const i = Math.min(slots.length - 1, Math.max(0, deleting ? input.value.length : input.value.length - 1))
      const r = slots[i].getBoundingClientRect()
      keyDust(r.left + r.width / 2, r.top + 3, r.bottom, deleting, fixed)
      return
    }
    const p = caretPoint(input)
    keyDust(p.x, p.top, p.bottom, deleting, fixed)
  }

  const onFocusIn = (e) => {
    const el = e.target
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return
    if (el.tagName === "INPUT" && !TEXT_TYPES.has(el.type)) return
    if (el.closest("[data-no-vfx]") || el.parentElement?.parentElement?.querySelector("[data-slot='input-otp-slot']")) return
    focusSweep(el)
  }

  /* ----- slider drag ----- */
  let drag = null
  const onSliderDown = (e) => {
    const root = e.target instanceof Element ? e.target.closest("[data-slot='slider']") : null
    if (!root || isDisabled(root)) return
    drag = { root, x: null, t: 0, v: 0, lastPuff: 0, fixed: isFixed(root) }
  }
  const onMove = () => {
    if (!drag) return
    const thumb = drag.root.querySelector("[data-slot='slider-thumb']")
    if (!thumb) return
    const r = thumb.getBoundingClientRect()
    const x = r.left + r.width / 2
    const now = performance.now()
    if (drag.x != null) {
      const dt = Math.max(1, now - drag.t) / 1000
      drag.v = drag.v * 0.5 + ((x - drag.x) / dt) * 0.5
      if (Math.abs(drag.v) > 220 && now - drag.lastPuff > 55) {
        drag.lastPuff = now
        trailPuff(x, r.top + r.height / 2, Math.sign(drag.v), drag.fixed)
      }
    }
    drag.x = x
    drag.t = now
  }
  const onUp = () => {
    if (!drag) return
    const thumb = drag.root.querySelector("[data-slot='slider-thumb']")
    if (thumb && Math.abs(drag.v) > 700 && performance.now() - drag.t < 80) {
      const r = thumb.getBoundingClientRect()
      fling(r.left + r.width / 2, r.top + r.height / 2, Math.sign(drag.v), drag.fixed)
    }
    drag = null
  }

  /* ----- toasts, tooltips, progress bars appearing ----- */
  const seenProgress = new WeakSet()
  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue
              io.unobserve(en.target)
              ride(en.target)
            }
          },
          { threshold: 0.6 },
        )
      : null
  const watchProgress = (root) => {
    if (!io) return
    const list = root.matches?.("[data-slot='progress-indicator']") ? [root] : root.querySelectorAll?.("[data-slot='progress-indicator']") ?? []
    for (const el of list) {
      if (seenProgress.has(el)) continue
      seenProgress.add(el)
      io.observe(el)
    }
  }
  watchProgress(document.body)

  const handleAdded = (node) => {
    if (!(node instanceof Element)) return
    const toasts = node.matches("[data-slot='toast']") ? [node] : node.querySelectorAll("[data-slot='toast']")
    for (const t of toasts) requestAnimationFrame(() => toastIn(t))
    const tips = node.matches("[data-slot='tooltip-content']") ? [node] : node.querySelectorAll("[data-slot='tooltip-content']")
    for (const t of tips) requestAnimationFrame(() => tipPop(t))
    watchProgress(node)
  }
  const mo = new MutationObserver((records) => {
    for (const rec of records) for (const n of rec.addedNodes) handleAdded(n)
  })
  mo.observe(document.body, { childList: true, subtree: true })

  const opts = { capture: true, passive: true }
  document.addEventListener("pointerdown", onPointerDown, opts)
  document.addEventListener("pointerdown", onSliderDown, opts)
  document.addEventListener("pointermove", onMove, opts)
  document.addEventListener("pointerup", onUp, opts)
  document.addEventListener("pointercancel", onUp, opts)
  document.addEventListener("click", onClick, opts)
  document.addEventListener("input", onInput, opts)
  document.addEventListener("focusin", onFocusIn, opts)
  window.addEventListener("resize", resizeLayer, { passive: true })

  return () => {
    document.removeEventListener("pointerdown", onPointerDown, opts)
    document.removeEventListener("pointerdown", onSliderDown, opts)
    document.removeEventListener("pointermove", onMove, opts)
    document.removeEventListener("pointerup", onUp, opts)
    document.removeEventListener("pointercancel", onUp, opts)
    document.removeEventListener("click", onClick, opts)
    document.removeEventListener("input", onInput, opts)
    document.removeEventListener("focusin", onFocusIn, opts)
    window.removeEventListener("resize", resizeLayer)
    mo.disconnect()
    io?.disconnect()
    disposeLayer()
  }
}
