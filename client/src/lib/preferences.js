import { useSyncExternalStore } from "react"

/*
 * App preferences: theme, animation level and button effects. Saved in
 * localStorage on this device (the API has no settings endpoint) and applied
 * the moment they change.
 *
 * Reduced motion is honoured everywhere by answering the
 * `prefers-reduced-motion` media query with the user's choice. Motion's hooks,
 * anime.js scopes and the 3D scene all read that query, so one switch here
 * reaches every animation in the app.
 */

const KEY = "cramrumble.prefs"
export const DEFAULT_PREFS = Object.freeze({ theme: "system", motion: "system", effects: true })

const THEMES = ["light", "dark", "system"]
const MOTIONS = ["system", "reduce", "full"]

function sanitize(raw) {
  const p = raw && typeof raw === "object" ? raw : {}
  return {
    theme: THEMES.includes(p.theme) ? p.theme : DEFAULT_PREFS.theme,
    motion: MOTIONS.includes(p.motion) ? p.motion : DEFAULT_PREFS.motion,
    effects: typeof p.effects === "boolean" ? p.effects : DEFAULT_PREFS.effects,
  }
}

function read() {
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? "null"))
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

const hasWindow = typeof window !== "undefined"
const nativeMatch = hasWindow ? window.matchMedia.bind(window) : null
const darkQuery = nativeMatch?.("(prefers-color-scheme: dark)")
const reduceQuery = nativeMatch?.("(prefers-reduced-motion: reduce)")
const mobileQuery = nativeMatch?.("(max-width: 767px), (pointer: coarse)")

let prefs = hasWindow ? read() : { ...DEFAULT_PREFS }
const listeners = new Set()

const systemDark = () => !!darkQuery?.matches
const systemReduce = () => !!reduceQuery?.matches || !!mobileQuery?.matches

export const resolveTheme = (p = prefs) => (p.theme === "system" ? (systemDark() ? "dark" : "light") : p.theme)
export const isReducedMotion = (p = prefs) => (p.motion === "system" ? systemReduce() : p.motion === "reduce")

function makeSnapshot() {
  return { ...prefs, resolvedTheme: resolveTheme(), reducedMotion: isReducedMotion() }
}
let snapshot = makeSnapshot()

/* ---------- reduced-motion media query, answered by the preference ---------- */

function fakeQuery(media, get) {
  const target = new EventTarget()
  const mql = Object.assign(target, {
    media,
    onchange: null,
    addListener: (fn) => target.addEventListener("change", fn),
    removeListener: (fn) => target.removeEventListener("change", fn),
  })
  Object.defineProperty(mql, "matches", { get, enumerable: true })
  let last = get()
  return {
    mql,
    sync() {
      const now = get()
      if (now === last) return
      last = now
      const ev = new Event("change")
      Object.defineProperties(ev, { matches: { value: now }, media: { value: media } })
      target.dispatchEvent(ev)
      mql.onchange?.(ev)
    },
  }
}

const reduceFake = hasWindow ? fakeQuery("(prefers-reduced-motion: reduce)", () => isReducedMotion()) : null
const noPrefFake = hasWindow ? fakeQuery("(prefers-reduced-motion: no-preference)", () => !isReducedMotion()) : null

if (hasWindow) {
  window.matchMedia = (query) => {
    const q = String(query).replace(/\s+/g, "").toLowerCase()
    if (q === "(prefers-reduced-motion:reduce)" || q === "(prefers-reduced-motion)") return reduceFake.mql
    if (q === "(prefers-reduced-motion:no-preference)") return noPrefFake.mql
    return nativeMatch(query)
  }
}

/* ---------- applying to the document ---------- */

function apply({ animate = false } = {}) {
  if (!hasWindow) return
  const root = document.documentElement
  const theme = resolveTheme()
  const flip = () => {
    root.classList.toggle("dark", theme === "dark")
    root.style.colorScheme = theme
    root.dataset.motion = isReducedMotion() ? "reduce" : "full"
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#1d1d21" : "#f3eee4")
  }
  const changing = root.classList.contains("dark") !== (theme === "dark")
  // A short crossfade between themes, where the browser supports it.
  if (animate && changing && !isReducedMotion() && document.startViewTransition) document.startViewTransition(flip)
  else flip()
}

function emit(opts) {
  snapshot = makeSnapshot()
  apply(opts)
  reduceFake?.sync()
  noPrefFake?.sync()
  listeners.forEach((fn) => fn())
}

export function getPreferences() {
  return snapshot
}

export function setPreferences(patch) {
  const next = sanitize({ ...prefs, ...(typeof patch === "function" ? patch(prefs) : patch) })
  if (next.theme === prefs.theme && next.motion === prefs.motion && next.effects === prefs.effects) return
  prefs = next
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
  emit({ animate: true })
}

export function resetPreferences() {
  prefs = { ...DEFAULT_PREFS }
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* storage blocked */
  }
  emit({ animate: true })
}

export function subscribePreferences(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** `[prefs, setPreferences]`; prefs also carries `resolvedTheme` and `reducedMotion`. */
export function usePreferences() {
  const p = useSyncExternalStore(subscribePreferences, getPreferences, getPreferences)
  return [p, setPreferences]
}

if (hasWindow) {
  apply()
  // "System" follows the device live.
  darkQuery?.addEventListener("change", () => prefs.theme === "system" && emit({ animate: true }))
  reduceQuery?.addEventListener("change", () => prefs.motion === "system" && emit())
  mobileQuery?.addEventListener("change", () => prefs.motion === "system" && emit())
  // Another tab changed them.
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return
    prefs = read()
    emit()
  })
}
