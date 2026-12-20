import { useState } from "react"
import { motion, useReducedMotion } from "motion/react"

import { formatNumber, ordinal } from "@/components/dashboard/format"
import { ArrowRightIcon, CrownIcon, LayoutDashboardIcon, LogOutIcon, PlusIcon, RefreshCwIcon, TargetIcon, TrophyIcon } from "@/components/icons"
import { EASE_OUT, SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Avatar } from "@/components/room/Players"
import { TEAMS } from "@/components/room/constants"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { appendQuizQuestions } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { createRoom, leaveRoom, roomError } from "@/lib/room"
import { navigate } from "@/lib/router"
import { cn } from "@/lib/utils"

import { byScore, ranks } from "./constants"
import { Count } from "./Ticker"

/**
 * Final standings from `game-finished` (SPEC §5.3). The leaderboard entries are
 * read as `game_results` players (§2.4); anything missing falls back to the
 * live room so a reload after the end still shows a board.
 */
function rowsFor(room, final) {
  if (final?.leaderboard?.length) return final.leaderboard
  const sorted = byScore(room.players)
  const r = ranks(sorted)
  return sorted.map((p, i) => ({ ...p, rank: r[i] }))
}

const PODIUM = [
  { place: 2, height: "h-24 sm:h-28", tone: "bg-sky", delay: 0.25 },
  { place: 1, height: "h-32 sm:h-40", tone: "bg-main", delay: 0.45 },
  { place: 3, height: "h-16 sm:h-20", tone: "bg-periwinkle", delay: 0.1 },
]

function Podium({ rows, meId, user }) {
  const reduce = useReducedMotion()
  const top = [rows[1], rows[0], rows[2]]
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-3 items-end gap-2 border-b-2 border-border sm:gap-4" aria-hidden="true">
      {PODIUM.map((slot, i) => {
        const p = top[i]
        if (!p) return <span key={slot.place} />
        return (
          <div key={p.playerId} className="flex min-w-0 flex-col items-center">
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -30, scale: 0.7 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ ...SPRING_PLAYFUL, delay: slot.delay + 0.35 }}
              className="relative mb-2 flex flex-col items-center"
            >
              {slot.place === 1 && <CrownIcon className="absolute -top-6 size-6 text-foreground" />}
              <Avatar player={p} me={p.playerId === meId} user={user} className={cn(slot.place === 1 ? "size-16 sm:size-20" : "size-12 sm:size-16")} />
              <span className="mt-1.5 max-w-full truncate text-sm font-bold sm:text-base">{p.displayName}</span>
              <span className="text-xs font-bold text-foreground/60 tabular">{formatNumber(p.score)}</span>
            </motion.div>
            <motion.div
              initial={reduce ? { opacity: 0 } : { scaleY: 0 }}
              animate={{ opacity: 1, scaleY: 1 }}
              transition={{ ...SPRING, delay: slot.delay }}
              className={cn("flex w-full origin-bottom items-start justify-center rounded-t-xl border-2 border-b-0 border-border pt-2 text-ink", slot.tone, slot.height)}
            >
              <span className="font-display text-2xl font-bold sm:text-3xl">{slot.place}</span>
            </motion.div>
          </div>
        )
      })}
    </div>
  )
}

function TeamVerdict({ final, room }) {
  const scores = final?.teamScores ?? (room.teams ? { red: room.teams.red.score, blue: room.teams.blue.score } : null)
  if (!scores) return null
  const winner = final ? final.winnerTeamId : scores.red === scores.blue ? null : scores.red > scores.blue ? "red" : "blue"
  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-2 overflow-hidden rounded-2xl border-2 border-border shadow-brutal-lg">
      {["red", "blue"].map((t) => (
        <div key={t} className={cn("flex flex-col items-center gap-1 px-4 py-5", TEAMS[t].tone, TEAMS[t].text, t === "red" && "border-r-2 border-border")}>
          <span className="flex items-center gap-1.5 text-sm font-bold">
            {winner === t && <TrophyIcon className="size-4" />} {TEAMS[t].name}
          </span>
          <Count value={scores[t]} className="font-display text-4xl font-bold sm:text-5xl" />
        </div>
      ))}
    </div>
  )
}

function MyCard({ me, mode, solo }) {
  const reduce = useReducedMotion()
  if (!me) return null
  const accuracy = typeof me.accuracy === "number" ? me.accuracy : null
  const weak = me.weakTopics ?? []
  return (
    <motion.section
      aria-label="Your game"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT, delay: solo ? 0.15 : 0.9 }}
      className="flex flex-col gap-4 rounded-2xl border-2 border-border bg-surface p-5 shadow-shadow"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xl font-semibold">{solo ? "Your summary" : `You finished ${ordinal(me.rank)}`}</h3>
        <Count value={me.score} className="font-display text-2xl font-bold" />
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border-2 border-border bg-secondary-background px-3 py-2">
          <dt className="text-xs font-bold text-foreground/60">Accuracy</dt>
          <dd className="font-display text-xl font-bold tabular">{accuracy == null ? "–" : `${accuracy}%`}</dd>
        </div>
        <div className="rounded-xl border-2 border-border bg-secondary-background px-3 py-2">
          <dt className="text-xs font-bold text-foreground/60">Right answers</dt>
          <dd className="font-display text-xl font-bold tabular">
            {me.correctCount ?? "–"}
            {me.totalAnswered != null && <span className="text-base text-foreground/50"> / {me.totalAnswered}</span>}
          </dd>
        </div>
      </dl>
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold">
          <TargetIcon className="size-4" /> {weak.length ? "Worth another pass" : mode === "team_battle" && !me.totalAnswered ? "You cheered this one on" : "No weak spots this game"}
        </p>
        {weak.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {weak.map((t) => (
              <li key={t} className="rounded-full border-2 border-border bg-tomato/15 px-2.5 text-sm leading-6 font-semibold">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.section>
  )
}

export function Results({ room, final, meId, user, onLeave }) {
  const reduce = useReducedMotion()
  const { token } = useAuth()
  const [adding, setAdding] = useState(false)
  const rows = rowsFor(room, final)
  const me = rows.find((r) => r.playerId === meId)
  const mode = final?.mode ?? room.settings.mode
  const team = mode === "team_battle"
  const solo = !team && rows.length === 1
  const canAddMore = solo && mode === "cram" && !!user && !!token && !!room.quizId && room.totalQuestions < 30
  const tiedTop = rows.filter((r) => r.rank === 1).length > 1
  const headline = solo
    ? "Good job!"
    : team
      ? (() => {
          const w = final?.winnerTeamId
          return w ? `${TEAMS[w].name} wins` : "Dead heat"
        })()
      : tiedTop
        ? "A tie at the top"
        : rows[0]?.playerId === meId
          ? "You won"
          : `${rows[0]?.displayName ?? "Someone"} wins`

  const addMoreAndPlay = async () => {
    setAdding(true)
    try {
      const { addedCount } = await appendQuizQuestions(token, room.quizId, { count: 5 })
      toast.add({
        title: `Added ${addedCount} new question${addedCount === 1 ? "" : "s"}`,
        description: "Opening a fresh solo Cram room with your updated quiz.",
        type: "success",
      })
      await leaveRoom()
      const code = await createRoom({
        token,
        quizId: room.quizId,
        mode: "cram",
        timeLimitSec: null,
        displayName: user?.username,
      })
      navigate(`/room/${code}`)
    } catch (err) {
      toast.add({ title: "Couldn't add more questions", description: roomError(err), type: "error" })
      setAdding(false)
    }
  }

  return (
    <main id="main" className="mx-auto mt-4 flex w-full max-w-3xl flex-col gap-6">
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className="text-center"
      >
        <h2 className="text-4xl font-semibold text-balance sm:text-5xl">{headline}</h2>
        <p className="mt-2 font-medium text-foreground/65">
          {room.quizTitle} · {room.totalQuestions} questions
        </p>
      </motion.div>

      {!solo && (team ? <TeamVerdict final={final} room={room} /> : <Podium rows={rows} meId={meId} user={user} />)}

      {solo ? (
        <div className="mx-auto w-full max-w-md">
          <MyCard me={me} mode={mode} solo />
        </div>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <MyCard me={me} mode={mode} solo={false} />
          <motion.section
            aria-labelledby="final-title"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 1 }}
            className="rounded-2xl border-2 border-border bg-surface shadow-shadow"
          >
            <h3 id="final-title" className="border-b-2 border-border px-4 py-3 text-lg font-semibold">
              Everyone
            </h3>
            <ol className="flex flex-col gap-1 p-2">
              {rows.map((p) => (
                <li
                  key={p.playerId}
                  className={cn("flex min-w-0 items-center gap-2.5 rounded-xl border-2 px-2 py-1.5", p.playerId === meId ? "border-border bg-main/25" : "border-transparent")}
                >
                  <span className="w-6 shrink-0 text-center font-display text-sm font-bold tabular">{p.rank}</span>
                  <span className="relative shrink-0">
                    <Avatar player={p} me={p.playerId === meId} user={user} className="size-8" />
                    {p.teamId && <span className={cn("absolute -right-1 -bottom-1 size-3 rounded-full border-2 border-border", TEAMS[p.teamId].tone)} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.displayName}</span>
                  {typeof p.accuracy === "number" && <span className="hidden shrink-0 text-xs font-bold text-foreground/55 tabular min-[420px]:inline">{p.accuracy}%</span>}
                  <span className="w-16 shrink-0 text-right text-sm font-bold tabular">{formatNumber(p.score)}</span>
                </li>
              ))}
            </ol>
          </motion.section>
        </div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: solo ? 0.3 : 1.2 }}
        className="flex flex-col-reverse items-stretch justify-center gap-3 pb-6 sm:flex-row sm:items-center"
      >
        {user ? (
          <>
            <Button size="lg" variant={canAddMore ? "neutral" : "default"} className={cn("h-12 px-6 text-base font-semibold", !canAddMore && "bg-ink text-main")} onClick={() => onLeave("/dashboard")}>
              <LayoutDashboardIcon className="size-5!" /> Back to dashboard
            </Button>
            {canAddMore && (
              <Button size="lg" className="h-12 bg-ink px-6 text-base font-semibold text-main" disabled={adding} onClick={addMoreAndPlay}>
                {adding ? <RefreshCwIcon className="size-5! animate-spin" /> : <PlusIcon className="size-5!" />}
                {adding ? "Generating 5 more…" : "Add 5 more questions"}
              </Button>
            )}
          </>
        ) : (
          <>
            <Button size="lg" variant="neutral" className="h-12 px-6 text-base font-semibold" onClick={() => onLeave("/")}>
              <LogOutIcon className="size-5!" /> Leave
            </Button>
            <Button size="lg" className="h-12 bg-ink px-6 text-base font-semibold text-main" onClick={() => onLeave("/register")}>
              Keep your scores, free <ArrowRightIcon className="size-5!" />
            </Button>
          </>
        )}
      </motion.div>
    </main>
  )
}
