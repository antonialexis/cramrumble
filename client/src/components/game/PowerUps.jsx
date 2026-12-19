import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { Avatar } from "@/components/room/Players"
import { SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { toast } from "@/components/ui/toast"
import { activatePowerUp, roomError } from "@/lib/room"
import { cn } from "@/lib/utils"

import { POWER_UPS } from "./constants"

function Slot({ powerUp, disabled, onUse, players, meId }) {
  const meta = POWER_UPS[powerUp]
  const [open, setOpen] = useState(false)
  const button = (props) => (
    <button
      type="button"
      disabled={disabled}
      title={meta.blurb}
      {...props}
      className={cn(
        "flex h-11 min-w-0 items-center gap-2 rounded-lg border-2 border-border bg-periwinkle px-2.5 text-left text-ink shadow-brutal-sm transition-[transform,box-shadow] duration-150",
        "hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none disabled:opacity-45 disabled:hover:translate-0 disabled:hover:shadow-brutal-sm",
        "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2",
      )}
    >
      <meta.icon className="size-5 shrink-0" />
      <span className="min-w-0">
        <span className="block text-sm leading-tight font-bold">{meta.label}</span>
        <span className="hidden text-[11px] leading-tight font-semibold text-ink/70 @min-[34rem]/stage:block">{meta.blurb}</span>
      </span>
    </button>
  )

  if (!meta.target) return button({ onClick: () => onUse(powerUp) })

  const others = players.filter((p) => p.playerId !== meId && p.connected)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={button({})} />
      <PopoverContent side="top" align="start" className="w-64 gap-2 bg-surface p-2 shadow-shadow">
        <p className="px-1.5 pt-1 text-sm font-bold">{powerUp === "steal_points" ? "Steal from" : "Scramble"} who?</p>
        <ul className="flex flex-col gap-1">
          {others.map((p) => {
            const empty = powerUp === "steal_points" && !(p.lastRoundPoints > 0)
            return (
              <li key={p.playerId}>
                <button
                  type="button"
                  disabled={empty}
                  onClick={() => {
                    setOpen(false)
                    onUse(powerUp, p.playerId)
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg border-2 border-transparent px-1.5 py-1.5 text-left hover:border-border hover:bg-secondary-background disabled:opacity-45 disabled:hover:border-transparent disabled:hover:bg-transparent"
                >
                  <Avatar player={p} className="size-8" />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.displayName}</span>
                  {powerUp === "steal_points" && (
                    <span className="shrink-0 text-xs font-bold text-foreground/60 tabular">{empty ? "0 last round" : `+${Math.round(p.lastRoundPoints * 0.2)}`}</span>
                  )}
                </button>
              </li>
            )
          })}
          {!others.length && <li className="px-1.5 py-2 text-sm text-foreground/60">Nobody else is here.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/** Up to two earned power-ups (SPEC §5.4 B). Self-buffs only work before you answer. */
export function PowerUpTray({ powerUps = [], players, meId, answered, live }) {
  const reduce = useReducedMotion()
  const [busy, setBusy] = useState(false)

  const use = async (powerUp, targetPlayerId) => {
    setBusy(true)
    try {
      await activatePowerUp(powerUp, targetPlayerId)
      if (powerUp === "fifty_fifty") toast.add({ title: "Two wrong answers are gone", type: "success" })
      if (powerUp === "double_points") toast.add({ title: "Double points on this one", type: "success" })
    } catch (err) {
      toast.add({ title: "Power-up not used", description: roomError(err), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" aria-label="Your power-ups">
      <AnimatePresence initial={false} mode="popLayout">
        {powerUps.map((p, i) => (
          <motion.div
            key={`${p}-${i}`}
            layout={!reduce}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4, rotate: -8 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: -12 }}
            transition={SPRING_PLAYFUL}
          >
            <Slot
              powerUp={p}
              players={players}
              meId={meId}
              onUse={use}
              disabled={busy || !live || (!POWER_UPS[p].target && answered)}
            />
          </motion.div>
        ))}
      </AnimatePresence>
      {powerUps.length < 2 && (
        <span className="flex h-11 items-center rounded-lg border-2 border-dashed border-border/40 px-3 text-xs font-semibold text-foreground/55">
          {powerUps.length ? "One more slot" : "Two right in a row earns a power-up"}
        </span>
      )}
    </div>
  )
}
