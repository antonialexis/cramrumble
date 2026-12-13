import { FlameIcon, PartyPopperIcon, SwordsIcon, TargetIcon, TrophyIcon } from "@/components/icons"

/** Game modes (SPEC §2.4 `mode`). Quizzes are mode-agnostic; the host picks one per room. */
export const MODES = {
  cram: { label: "Cram", blurb: "Solo speedrun. Beat your own best.", icon: FlameIcon, tone: "bg-saffron" },
  party: { label: "Party", blurb: "Free-for-all with power-ups.", icon: PartyPopperIcon, tone: "bg-lime" },
  team_battle: { label: "Team Battle", blurb: "Red vs Blue, turn by turn.", icon: SwordsIcon, tone: "bg-sky" },
}

export const DIFFICULTY = {
  easy: { label: "Easy", pips: 1, tone: "bg-lime" },
  medium: { label: "Medium", pips: 2, tone: "bg-saffron" },
  hard: { label: "Hard", pips: 3, tone: "bg-tomato" },
  mixed: { label: "Mixed", pips: 0, tone: "bg-periwinkle" },
}

/** Card art tones, cycled by quiz id so a quiz keeps its colour across reloads. */
export const CARD_TONES = ["bg-periwinkle", "bg-lime", "bg-sky", "bg-tomato", "bg-saffron", "bg-[#ff9ed2]"]

export function toneFor(id = "") {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return CARD_TONES[h % CARD_TONES.length]
}

const numberFmt = new Intl.NumberFormat()
export const formatNumber = (n) => numberFmt.format(Math.round(n))

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" })
const UNITS = [
  ["year", 31536e6],
  ["month", 2592e6],
  ["week", 6048e5],
  ["day", 864e5],
  ["hour", 36e5],
  ["minute", 6e4],
]

/** "2 days ago", "yesterday", "just now". */
export function timeAgo(iso, now = Date.now()) {
  const diff = Date.parse(iso) - now
  for (const [unit, ms] of UNITS) if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit)
  return "just now"
}

const dateFmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
export const shortDate = (iso) => dateFmt.format(new Date(iso))

export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 5) return "Late-night cram"
  if (h < 12) return "Morning"
  if (h < 18) return "Afternoon"
  return "Evening"
}

export const initials = (name = "") =>
  name
    .replace(/[^A-Za-z0-9 _-]/g, "")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?"

export function ordinal(n) {
  const s = ["th", "st", "nd", "rd"]
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

/** Turns recent results into the bell's update feed. */
export function buildUpdates(recent, weakTopics) {
  const items = recent.slice(0, 4).map((r) => {
    const mode = MODES[r.mode]
    const rank = r.mySummary.rank
    return {
      id: r._id,
      icon: rank === 1 ? TrophyIcon : mode.icon,
      tone: rank === 1 ? "bg-main" : mode.tone,
      title: rank === 1 ? `You won ${r.quizTitle}` : `${ordinal(rank)} place in ${r.quizTitle}`,
      meta: `${mode.label} · ${r.mySummary.accuracy}% accuracy · ${timeAgo(r.endedAt)}`,
    }
  })
  if (weakTopics.length)
    items.splice(1, 0, {
      id: "weak",
      icon: TargetIcon,
      tone: "bg-tomato text-white",
      title: `${weakTopics.length} topic${weakTopics.length === 1 ? "" : "s"} under 70%`,
      meta: `Weakest: ${weakTopics[0].topic} at ${weakTopics[0].accuracy}%`,
    })
  return items
}
