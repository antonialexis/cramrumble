import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { CheckIcon, FlameIcon } from "@/components/icons"
import { SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Avatar } from "@/components/room/Players"
import { TEAMS } from "@/components/room/constants"
import { cn } from "@/lib/utils"

import { byScore, ranks } from "./constants"
import { Count } from "./Ticker"

/**
 * Live scoreboard. Rows slide into their new order after each reveal.
 * During a question it shows who has answered (never what they picked).
 */
export function Standings({ room, meId, user, phase, limit, className }) {
  const reduce = useReducedMotion()
  const sorted = byScore(room.players)
  const rank = ranks(sorted)
  let rows = sorted.map((p, i) => ({ p, rank: rank[i] }))
  if (limit && rows.length > limit) {
    const mine = rows.find((r) => r.p.playerId === meId)
    rows = rows.slice(0, limit)
    if (mine && !rows.includes(mine)) rows = [...rows.slice(0, limit - 1), mine]
  }
  const waitingOn = phase === "question" && room.activeTurnPlayerIds ? new Set(Object.values(room.activeTurnPlayerIds)) : null

  return (
    <section aria-labelledby="standings-title" className={cn("rounded-2xl border-2 border-border bg-surface shadow-shadow", className)}>
      <header className="flex items-center justify-between gap-2 border-b-2 border-border px-4 py-3">
        <h2 id="standings-title" className="text-lg font-semibold">
          Standings
        </h2>
        <span className="text-xs font-bold text-foreground/60 tabular">{room.players.length} playing</span>
      </header>
      <ol className="flex flex-col gap-1.5 p-2">
        <AnimatePresence initial={false}>
          {rows.map(({ p, rank: r }) => {
            const me = p.playerId === meId
            const thinking = phase === "question" && p.connected && !p.hasAnswered && (!waitingOn || waitingOn.has(p.playerId))
            return (
              <motion.li
                key={p.playerId}
                layout={!reduce}
                transition={SPRING}
                className={cn(
                  "flex min-w-0 items-center gap-2.5 rounded-xl border-2 px-2 py-1.5",
                  me ? "border-border bg-main/25" : "border-transparent",
                  !p.connected && "opacity-50",
                )}
              >
                <span className={cn("w-5 shrink-0 text-center font-display text-sm font-bold tabular", r === 1 && "text-foreground", r > 1 && "text-foreground/55")}>{r}</span>
                <span className="relative shrink-0">
                  <Avatar player={p} me={me} user={user} className="size-9" />
                  {p.teamId && (
                    <span aria-label={TEAMS[p.teamId].name} className={cn("absolute -right-1 -bottom-1 size-3.5 rounded-full border-2 border-border", TEAMS[p.teamId].tone)} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{p.displayName}</span>
                    {me && <span className="shrink-0 rounded-full border-2 border-border bg-ink px-1.5 text-[10px] leading-4 font-bold text-cream">You</span>}
                  </span>
                  <span className="flex items-center gap-1 text-xs font-bold text-foreground/60">
                    <Count value={p.score} />
                    {p.streak >= 2 && (
                      <span className="ml-1 inline-flex items-center gap-0.5 text-foreground/75" title={`${p.streak} right in a row`}>
                        <FlameIcon className="size-3" /> {p.streak}
                      </span>
                    )}
                  </span>
                </span>
                <span className="flex w-14 shrink-0 justify-end">
                  {phase === "question" && p.hasAnswered && (
                    <motion.span
                      initial={reduce ? false : { scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={SPRING_PLAYFUL}
                      aria-label="Answered"
                      className="grid size-6 place-items-center rounded-full border-2 border-border bg-lime text-ink"
                    >
                      <CheckIcon className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  )}
                  {thinking && <span className="text-[11px] font-semibold text-foreground/45">thinking</span>}
                  {phase === "reveal" && p.lastRoundPoints > 0 && (
                    <motion.span
                      initial={reduce ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SPRING_PLAYFUL}
                      className="rounded-full border-2 border-border bg-lime px-1.5 text-[11px] leading-4 font-bold text-ink tabular"
                    >
                      +{p.lastRoundPoints}
                    </motion.span>
                  )}
                </span>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ol>
    </section>
  )
}
