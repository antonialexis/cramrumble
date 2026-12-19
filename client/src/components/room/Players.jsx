import { useMemo } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { UserAvatar } from "@/components/account/UserAvatar"
import { ArrowRightIcon, StarIcon } from "@/components/icons"
import { EASE_OUT, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { avatarSrc } from "@/lib/avatar"
import { cn } from "@/lib/utils"

import { TEAMS } from "./constants"


export function Avatar({ player, me, user, className }) {
  const src = useMemo(() => avatarSrc({ seed: player.displayName, motion: false }), [player.displayName])
  if (me && user) return <UserAvatar user={user} className={className} />
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-border bg-periwinkle", className)}>
      <img src={src} alt="" draggable={false} className="size-full object-cover" />
    </span>
  )
}

function Tags({ player, me }) {
  return (
    <>
      {player.isHost && (
        <span className="inline-flex items-center gap-1 rounded-full border-2 border-border bg-main px-1.5 text-[11px] leading-4 font-bold text-ink">
          <StarIcon className="size-3" strokeWidth={2.5} /> Host
        </span>
      )}
      {me && <span className="rounded-full border-2 border-border bg-ink px-1.5 text-[11px] leading-4 font-bold text-cream">You</span>}
    </>
  )
}

const pop = (reduce, i = 0) =>
  reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, scale: 0.6, y: 14, rotate: i % 2 ? 5 : -5 },
        animate: { opacity: 1, scale: 1, y: 0, rotate: 0, transition: SPRING_PLAYFUL },
        exit: { opacity: 0, scale: 0.8, transition: { duration: 0.18, ease: EASE_OUT } },
      }

/** One player card in the free-for-all grid. New arrivals drop in with a little spin. */
function PlayerTile({ player, me, user, index }) {
  const reduce = useReducedMotion()
  return (
    <motion.li layout={!reduce} {...pop(reduce, index)} className="min-w-0">
      <div
        className={cn(
          "flex h-full flex-col items-center gap-2 rounded-xl border-2 border-border p-3 text-center transition-[opacity,background-color] duration-300",
          me ? "bg-main/25 shadow-brutal-sm" : "bg-surface",
          !player.connected && "opacity-55",
        )}
      >
        <span className="relative">
          <Avatar player={player} me={me} user={user} className="size-14" />
          {!player.connected && (
            <span className="absolute -right-1 -bottom-1 size-3.5 animate-pulse rounded-full border-2 border-border bg-tomato" aria-hidden="true" />
          )}
        </span>
        <span className="w-full min-w-0">
          <span className="block truncate font-semibold" title={player.displayName}>
            {player.displayName}
          </span>
          <span className="mt-1 flex min-h-[18px] flex-wrap items-center justify-center gap-1">
            {player.connected ? <Tags player={player} me={me} /> : <span className="text-xs font-bold text-foreground/70">Reconnecting…</span>}
          </span>
        </span>
      </div>
    </motion.li>
  )
}

function OpenSeat({ first }) {
  return (
    <li aria-hidden="true" className="min-w-0">
      <div className="grid h-full min-h-[8.5rem] place-items-center rounded-xl border-2 border-dashed border-border/40 p-3 text-center text-xs font-bold text-foreground/40">
        {first ? "Open seat" : ""}
      </div>
    </li>
  )
}

/** Free-for-all lobby (cram, party): everyone in one grid, plus a few open seats. */
export function PlayerGrid({ players, meId, user, maxPlayers }) {
  const open = Math.max(0, Math.min(maxPlayers - players.length, players.length < 4 ? 4 - players.length : players.length % 4 ? 4 - (players.length % 4) : 0))
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))] gap-3">
      <AnimatePresence initial={false} mode="popLayout">
        {players.map((p, i) => (
          <PlayerTile key={p.playerId} player={p} me={p.playerId === meId} user={user} index={i} />
        ))}
      </AnimatePresence>
      {Array.from({ length: open }, (_, i) => (
        <OpenSeat key={`open-${i}`} first={i === 0} />
      ))}
    </ul>
  )
}

function TeamRow({ player, me, user }) {
  const reduce = useReducedMotion()
  return (
    <motion.li
      layout={!reduce}
      layoutId={reduce ? undefined : `team-${player.playerId}`}
      {...pop(reduce)}
      transition={SPRING_PLAYFUL}
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-xl border-2 border-border bg-surface p-2",
        me && "shadow-brutal-sm",
        !player.connected && "opacity-55",
      )}
    >
      <Avatar player={player} me={me} user={user} className="size-10" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold" title={player.displayName}>
          {player.displayName}
        </span>
        {!player.connected && <span className="text-xs font-bold text-foreground/70">Reconnecting…</span>}
      </span>
      <span className="flex shrink-0 flex-wrap justify-end gap-1">
        <Tags player={player} me={me} />
      </span>
    </motion.li>
  )
}

/**
 * Team Battle lobby: Red and Blue side by side. Your own row can hop teams
 * (SPEC `switch-team`); rows glide between columns via shared layout ids.
 */
export function TeamBoard({ room, meId, user, onSwitch, switching }) {
  const byId = new Map(room.players.map((p) => [p.playerId, p]))
  const mine = byId.get(meId)?.teamId
  return (
    <div className="grid gap-3 @min-[34rem]/players:grid-cols-2">
      {["red", "blue"].map((teamId) => {
        const t = TEAMS[teamId]
        const ids = room.teams?.[teamId]?.memberOrder ?? []
        const members = ids.map((id) => byId.get(id)).filter(Boolean)
        const other = teamId === "red" ? "blue" : "red"
        return (
          <section key={teamId} aria-labelledby={`team-${teamId}`} className={cn("flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-border", t.soft)}>
            <header className={cn("flex items-center justify-between gap-2 border-b-2 border-border px-3 py-2", t.tone, t.text)}>
              <h3 id={`team-${teamId}`} className="font-semibold">
                {t.name}
              </h3>
              <span className="rounded-full border-2 border-border bg-surface px-2 text-xs leading-5 font-bold text-foreground tabular">{members.length}</span>
            </header>
            <ul className="flex min-h-28 flex-1 flex-col gap-2 p-2">
              <AnimatePresence initial={false} mode="popLayout">
                {members.map((p) => (
                  <TeamRow key={p.playerId} player={p} me={p.playerId === meId} user={user} />
                ))}
              </AnimatePresence>
              {members.length === 0 && (
                <li className="grid flex-1 place-items-center rounded-lg border-2 border-dashed border-border/40 p-3 text-center text-sm font-bold text-foreground/55">
                  Needs a player
                </li>
              )}
            </ul>
            {mine === other && (
              <div className="border-t-2 border-border p-2">
                <Button variant="neutral" className="w-full font-bold" disabled={switching} onClick={() => onSwitch(teamId)}>
                  Switch to {t.name.split(" ")[0]} <ArrowRightIcon />
                </Button>
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
