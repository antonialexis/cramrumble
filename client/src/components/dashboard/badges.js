import {
  CheckCheckIcon,
  CrownIcon,
  FlagIcon,
  FlameIcon,
  LayersIcon,
  TargetIcon,
  TrophyIcon,
  UsersIcon,
  ZapIcon,
} from "@/components/icons"

/**
 * Badges are worked out on the device from the match summaries the dashboard
 * already loads (SPEC §4.5 GET /api/results), so they need no extra API.
 * `played` uses the server's total; the rest look at the 20 newest matches.
 */
export const BADGES = [
  { id: "first", label: "First match", hint: "Finish your first match", icon: FlagIcon, tone: "bg-lime", goal: 1, of: (s) => s.played },
  { id: "champion", label: "Champion", hint: "Win a match", icon: CrownIcon, tone: "bg-main", goal: 1, of: (s) => s.wins },
  { id: "hat-trick", label: "Hat trick", hint: "Win 3 matches", icon: TrophyIcon, tone: "bg-main", goal: 3, of: (s) => s.wins },
  { id: "sharpshooter", label: "Sharpshooter", hint: "Get 90% or more right in a match", icon: TargetIcon, tone: "bg-sky", goal: 1, of: (s) => s.sharp },
  { id: "flawless", label: "Flawless", hint: "Answer every question right", icon: CheckCheckIcon, tone: "bg-lime", goal: 1, of: (s) => s.perfect },
  { id: "all-rounder", label: "All-rounder", hint: "Play Cram, Party and Team Battle", icon: LayersIcon, tone: "bg-periwinkle", goal: 3, of: (s) => s.modes },
  { id: "crowd", label: "Crowd pleaser", hint: "Play a match with 4 or more players", icon: UsersIcon, tone: "bg-sky", goal: 1, of: (s) => s.crowd },
  { id: "high-roller", label: "High roller", hint: "Score 4,000 points in one match", icon: ZapIcon, tone: "bg-main", goal: 1, of: (s) => s.high },
  { id: "regular", label: "Regular", hint: "Finish 10 matches", icon: FlameIcon, tone: "bg-periwinkle", goal: 10, of: (s) => s.played },
]

export function badgeStats(recent, total) {
  return {
    played: total,
    wins: recent.filter((r) => r.mySummary.rank === 1).length,
    sharp: recent.filter((r) => r.mySummary.accuracy >= 90).length,
    perfect: recent.filter((r) => r.mySummary.accuracy >= 100).length,
    modes: new Set(recent.map((r) => r.mode)).size,
    crowd: recent.filter((r) => r.playerCount >= 4).length,
    high: recent.filter((r) => r.mySummary.score >= 4000).length,
  }
}

/** Every badge with its progress: `value` capped at `goal`, `earned` once reached. */
export function computeBadges(recent, total) {
  const stats = badgeStats(recent, total)
  return BADGES.map((b) => {
    const value = Math.min(b.goal, b.of(stats))
    return { ...b, value, earned: value >= b.goal }
  })
}
