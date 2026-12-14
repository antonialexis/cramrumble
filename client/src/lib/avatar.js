import { useEffect, useMemo, useSyncExternalStore } from "react"

import { createAvatar } from "@/vendor/inkfolk/generate.ts"

/*
 * Profile pictures, drawn locally by Inkfolk (MIT, vendored in src/vendor/inkfolk).
 * Nothing is uploaded: the API has no avatar field, so the choice is saved
 * per account on this device.
 *
 * Shape: { seed, style: "folk" | "ink", gender: "auto" | "masculine" | "feminine",
 *          detected?: { gender: "masculine" | "feminine" | null, name: string | null } }
 */

export const AVATAR_STYLES = [
  { id: "folk", label: "Color" },
  { id: "ink", label: "Ink" },
]

const keyFor = (user) => `cramrumble.avatar.${user?._id ?? user?.id ?? user?.username ?? "guest"}`
const listeners = new Set()
const notify = () => listeners.forEach((fn) => fn())

function readRaw(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function parse(raw, user) {
  const base = { seed: user?.username || "guest", style: "folk", gender: "auto", detected: undefined }
  if (!raw) return base
  try {
    const v = JSON.parse(raw)
    return {
      seed: typeof v.seed === "string" && v.seed.trim() ? v.seed.slice(0, 128) : base.seed,
      style: v.style === "ink" ? "ink" : "folk",
      gender: ["masculine", "feminine"].includes(v.gender) ? v.gender : "auto",
      detected: v.detected && typeof v.detected === "object" ? v.detected : undefined,
    }
  } catch {
    return base
  }
}

export function saveAvatar(user, config) {
  try {
    localStorage.setItem(keyFor(user), JSON.stringify(config))
  } catch {
    /* storage blocked: lasts for this visit only */
  }
  notify()
}

export function resetAvatar(user, detected) {
  saveAvatar(user, { seed: user.username, style: "folk", gender: "auto", detected })
}

/* ---------- reading a gender from a username ---------- */

const GENDER = { male: "masculine", female: "feminine" }

/**
 * Finds a first name in a handle and looks it up in an offline name list
 * (gender-detection-from-name, en/it/es/fr/de/tr). Handles like "maria.lopez",
 * "JohnDoe" or "johnuser" all work: separate words first, then the longest
 * known name at the start of a glued handle. Unknown names give null, which
 * draws from every face.
 */
export async function detectGender(username = "") {
  const { getGender } = await import("gender-detection-from-name")
  const words = username
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-zà-ÿ]+/)
    .filter((w) => w.length >= 2)
  const look = (name) => GENDER[getGender(name)] ?? null
  for (const w of words) {
    const g = look(w)
    if (g) return { gender: g, name: w }
  }
  for (const w of words) {
    for (let n = w.length - 1; n >= 3; n--) {
      const g = look(w.slice(0, n))
      if (g) return { gender: g, name: w.slice(0, n) }
    }
  }
  return { gender: null, name: null }
}

/* ---------- drawing ---------- */

/** The face's gender: the user's pick, or what the name suggests on "auto". */
export const effectiveGender = (config) =>
  config.gender === "auto" ? (config.detected?.gender ?? undefined) : config.gender

export function avatarSrc({ seed, style = "folk", gender, motion = true }) {
  const svg = createAvatar({
    style,
    seed: String(seed || "guest").slice(0, 128),
    shape: "square",
    size: 160,
    motion,
    traits: gender ? { gender } : {},
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** The signed-in user's avatar config, image and a setter. Detects gender once per account. */
export function useAvatar(user, { motion = true } = {}) {
  const key = keyFor(user)
  const raw = useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      const onStorage = (e) => e.key === key && fn()
      window.addEventListener("storage", onStorage)
      return () => {
        listeners.delete(fn)
        window.removeEventListener("storage", onStorage)
      }
    },
    () => readRaw(key),
  )
  const config = useMemo(() => parse(raw, user), [raw, user])
  const needsDetect = config.gender === "auto" && !config.detected && !!user?.username

  useEffect(() => {
    if (!needsDetect) return
    let live = true
    detectGender(user.username)
      .catch(() => ({ gender: null, name: null }))
      .then((detected) => live && saveAvatar(user, { ...config, detected }))
    return () => {
      live = false
    }
  }, [needsDetect, user, config])

  const gender = effectiveGender(config)
  const src = useMemo(
    () => (needsDetect ? null : avatarSrc({ seed: config.seed, style: config.style, gender, motion })),
    [needsDetect, config.seed, config.style, gender, motion],
  )
  return { config, src, ready: !needsDetect, save: (next) => saveAvatar(user, next) }
}
