import { HandCoinsIcon, ScissorsIcon, ShuffleIcon, ZapIcon } from "@/components/icons"

/** Party power-ups (SPEC §5.4 B), in words a player reads mid-question. */
export const POWER_UPS = {
  fifty_fifty: { label: "50/50", blurb: "Cut two wrong answers", icon: ScissorsIcon, target: false },
  double_points: { label: "Double", blurb: "This question scores twice", icon: ZapIcon, target: false },
  scramble_options: { label: "Scramble", blurb: "Shuffle someone's answers", icon: ShuffleIcon, target: true },
  steal_points: { label: "Steal", blurb: "Take 20% of their last round", icon: HandCoinsIcon, target: true },
}

export const LETTERS = ["A", "B", "C", "D"]

export const byScore = (players) => [...players].sort((a, b) => b.score - a.score || a.displayName.localeCompare(b.displayName))

/** Shared rank for equal scores ("1, 1, 3"). */
export const ranks = (sorted) => sorted.map((p) => sorted.findIndex((x) => x.score === p.score) + 1)
