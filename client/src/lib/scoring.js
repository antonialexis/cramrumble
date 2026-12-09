// Scoring rules from docs/SPEC.md §5.4 (Party Mode & Team Battle).

/** Speed score for a correct answer: 500..1000 depending on time left. */
export function speedScore(remainingMs, totalMs) {
  const ratio = totalMs > 0 ? Math.max(0, remainingMs / totalMs) : 0
  return Math.round(500 + 500 * ratio)
}

/** Streak bonus; `streak` already includes the current correct answer. */
export function streakBonus(streak) {
  return Math.max(0, Math.min(streak - 1, 5)) * 100
}

/** Round total for a correct Party Mode answer. */
export function partyPoints({ remainingMs, totalMs, streak, doublePoints = false }) {
  const total = speedScore(remainingMs, totalMs) + streakBonus(streak)
  return doublePoints ? total * 2 : total
}

/** Cram Mode: accuracy only. */
export const CRAM_POINTS = 100

/** Room codes: 6 chars, uppercase alphanumeric excluding 0, O, 1, I. */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
export const ROOM_CODE_PATTERN = "^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]+$"
export function isValidRoomCode(code) {
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)
}
