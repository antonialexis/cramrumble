import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { MODES } from "@/components/dashboard/format"
import { GameScreen } from "@/components/game/GameScreen"
import { LogOutIcon, RefreshCwIcon, UsersIcon, ZapIcon } from "@/components/icons"
import { Logo, LogoMark } from "@/components/landing/Logo"
import { EASE_OUT, SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { TEAMS } from "@/components/room/constants"
import { PlayerGrid, TeamBoard } from "@/components/room/Players"
import { RoomCodeCard } from "@/components/room/RoomCode"
import { HostSettings, ModeCard } from "@/components/room/Settings"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { avatarSrc } from "@/lib/avatar"
import { useAuth } from "@/lib/auth"
import {
  clearNotice,
  getPlayerId,
  leaveRoom,
  reconnectRoom,
  roomError,
  savedRoomCode,
  startGame,
  switchTeam,
  updateRoomSettings,
  useRoom,
} from "@/lib/room"
import { navigate } from "@/lib/router"
import { JoinPanel } from "@/pages/JoinPage"

function Connection({ state }) {
  if (state === "online" || state === "idle") return null
  return (
    <span role="status" className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-border bg-main px-3 text-xs font-bold text-ink">
      <RefreshCwIcon className="size-3.5 animate-spin" />
      <span className="hidden sm:inline">{state === "offline" ? "Offline" : "Reconnecting…"}</span>
    </span>
  )
}

function TopBar({ room, isHost, connection, onLeave }) {
  const m = MODES[room.settings.mode]
  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
      className="flex min-w-0 items-center gap-2 rounded-2xl border-2 border-border bg-surface p-2 shadow-shadow sm:gap-3 sm:px-3"
    >
      <LogoMark alt="CramRumble" className="size-10 md:hidden" />
      <Logo alt="CramRumble" className="hidden h-6 md:inline-flex" sizes="168px" />
      <span aria-hidden="true" className="hidden h-8 w-0.5 bg-border/15 md:block" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base leading-tight font-semibold sm:text-lg" title={room.quizTitle}>
          {room.quizTitle}
        </h1>
        <p className="flex min-w-0 items-center gap-1.5 truncate text-xs font-bold text-foreground/60">
          <m.icon className="size-3.5 shrink-0" />
          {m.label} · {room.totalQuestions} questions{isHost ? " · Hosting" : ""}
        </p>
      </div>
      <Connection state={connection} />
      <Button variant="neutral" className="shrink-0 px-3 font-bold" onClick={onLeave}>
        <LogOutIcon />
        <span className="hidden min-[420px]:inline">Leave</span>
      </Button>
    </motion.header>
  )
}

/** Live line under the players heading: the latest join/leave, announced politely. */
function Activity({ feed }) {
  const last = feed[feed.length - 1]
  const reduce = useReducedMotion()
  return (
    <p aria-live="polite" className="relative h-5 min-w-0 flex-1 overflow-hidden text-right text-sm font-semibold text-foreground/60">
      <AnimatePresence mode="popLayout" initial={false}>
        {last && (
          <motion.span
            key={last.id}
            initial={reduce ? { opacity: 0 } : { y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { y: -14, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="block truncate"
          >
            {last.text}
          </motion.span>
        )}
      </AnimatePresence>
    </p>
  )
}

function Dots() {
  const reduce = useReducedMotion()
  return (
    <span aria-hidden="true" className="inline-flex gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-current"
          animate={reduce ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
    </span>
  )
}

function Faces({ players }) {
  const shown = players.slice(0, 5)
  return (
    <span className="hidden shrink-0 -space-x-2.5 min-[560px]:flex">
      {shown.map((p) => (
        <img
          key={p.playerId}
          src={avatarSrc({ seed: p.displayName, motion: false })}
          alt=""
          className="size-9 rounded-lg border-2 border-border bg-periwinkle"
        />
      ))}
    </span>
  )
}

/** What stops the host from starting, in plain words (SPEC §5.2 start-game rules). */
function startBlocker(room) {
  const connected = room.players.filter((p) => p.connected)
  if (room.settings.mode === "team_battle") {
    const empty = ["red", "blue"].filter((t) => !connected.some((p) => p.teamId === t))
    if (empty.length === 2) return "Both teams need a player"
    if (empty.length === 1) return `${TEAMS[empty[0]].name} needs a player`
  }
  if (!connected.length) return "Nobody's connected"
  return null
}

function StartBar({ room, isHost, starting, onStart }) {
  const reduce = useReducedMotion()
  const connected = room.players.filter((p) => p.connected)
  const host = room.players.find((p) => p.playerId === room.hostPlayerId)
  const blocker = startBlocker(room)
  const solo = connected.length === 1

  return (
    <motion.div
      initial={reduce ? false : { y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ ...SPRING, delay: 0.2 }}
      className="sticky bottom-3 z-20 mt-5"
    >
      <div className="flex min-w-0 items-center gap-3 rounded-2xl border-2 border-border bg-surface p-2.5 shadow-brutal-lg sm:px-4">
        <Faces players={connected} />
        <p className="min-w-0 flex-1 pl-1 text-sm leading-snug font-semibold">
          {isHost ? (
            blocker ? (
              <span className="font-bold text-danger">{blocker}</span>
            ) : (
              <>
                <span className="block font-bold">
                  <span className="tabular">{connected.length}</span> {solo ? "player" : "players"} in
                </span>
                <span className="block text-xs text-foreground/60">{solo ? "Start solo, or wait for friends" : "Start when everyone's here"}</span>
              </>
            )
          ) : (
            <span>
              Waiting for <span className="font-bold">{host?.displayName ?? "the host"}</span> to start{" "}
              <span className="ml-1 inline-flex align-middle">
                <Dots />
              </span>
            </span>
          )}
        </p>
        {isHost && (
          <Button
            size="lg"
            className="h-12 shrink-0 bg-ink px-5 text-base font-semibold text-main sm:px-7"
            disabled={!!blocker || starting}
            onClick={onStart}
          >
            {starting ? <RefreshCwIcon className="size-5! animate-spin" /> : <ZapIcon className="size-5!" />}
            {solo && !blocker ? "Start solo" : "Start game"}
          </Button>
        )}
      </div>
    </motion.div>
  )
}

/** 3, 2, 1 on the volt screen once `question-started` arrives. */
function Countdown({ onDone }) {
  const reduce = useReducedMotion()
  const [n, setN] = useState(3)
  useEffect(() => {
    if (n === 0) {
      const t = setTimeout(onDone, reduce ? 250 : 450)
      return () => clearTimeout(t)
    }
    // Quick on purpose: the question clock is already running underneath.
    const t = setTimeout(() => setN((x) => x - 1), reduce ? 300 : 520)
    return () => clearTimeout(t)
  }, [n, onDone, reduce])
  return (
    <motion.div
      role="status"
      aria-live="assertive"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
      className="fixed inset-0 z-50 grid place-items-center bg-main text-ink"
    >
      <AnimatePresence mode="popLayout">
        <motion.span
          key={n}
          initial={reduce ? { opacity: 0 } : { scale: 2.2, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={reduce ? { opacity: 0 } : { scale: 0.4, opacity: 0, transition: { duration: 0.2 } }}
          transition={SPRING_PLAYFUL}
          className="font-display text-[min(42vw,18rem)] leading-none font-bold"
        >
          {n || "Go!"}
        </motion.span>
      </AnimatePresence>
    </motion.div>
  )
}

function Lobby({ room, connection, feed, game, user }) {
  const meId = getPlayerId()
  const isHost = room.hostPlayerId === meId
  const [busy, setBusy] = useState(false)
  const [starting, setStarting] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [counting, setCounting] = useState(false)
  const lastPhase = useRef(room.phase)

  // 3-2-1 only when this tab watched the lobby turn into the first question (not on a reload mid-game).
  useEffect(() => {
    if (lastPhase.current === "lobby" && room.phase === "question") setCounting(true)
    lastPhase.current = room.phase
  }, [room.phase])

  const leave = async (to) => {
    await leaveRoom()
    navigate(typeof to === "string" ? to : user ? "/dashboard" : "/")
  }

  const change = async (changes) => {
    setBusy(true)
    try {
      await updateRoomSettings(changes)
    } catch (err) {
      toast.add({ title: "Setting not changed", description: roomError(err), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  const onSwitch = async (teamId) => {
    setSwitching(true)
    try {
      await switchTeam(teamId)
    } catch (err) {
      toast.add({ title: "Couldn't switch teams", description: roomError(err), type: "error" })
    } finally {
      setSwitching(false)
    }
  }

  const onStart = async () => {
    setStarting(true)
    try {
      await startGame()
    } catch (err) {
      toast.add({ title: "Couldn't start", description: roomError(err), type: "error" })
    } finally {
      setStarting(false)
    }
  }

  const others = room.players.filter((p) => p.playerId !== meId && p.connected).length
  const inGame = room.phase === "question" || room.phase === "reveal"

  return (
    <>
      <div className="sticky top-0 z-30 pt-3 pb-2 before:pointer-events-none before:absolute before:-inset-x-6 before:top-0 before:-z-10 before:h-full before:bg-background/95 before:backdrop-blur-sm">
        <TopBar room={room} isHost={isHost} connection={connection} onLeave={() => ((isHost && others > 0) || inGame ? setConfirmLeave(true) : leave())} />
      </div>

      {room.phase !== "lobby" ? (
        <GameScreen room={room} game={game} user={user} meId={meId} onLeave={leave} />
      ) : (
        <>
          <main id="main" className="mt-3 grid items-start gap-5 lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.05 }}>
              <RoomCodeCard code={room.roomCode} isHost={isHost} playerCount={room.players.length} maxPlayers={room.settings.maxPlayers} />
            </motion.div>

            <motion.section
              aria-labelledby="players-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.1 }}
              className="@container/players flex min-w-0 flex-col rounded-2xl border-2 border-border bg-surface shadow-brutal-lg lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-stretch"
            >
              <header className="flex min-w-0 items-center gap-3 border-b-2 border-border px-4 py-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-border bg-periwinkle text-ink">
                  <UsersIcon className="size-[18px]" />
                </span>
                <h2 id="players-title" className="text-lg font-semibold">
                  Players
                </h2>
                <span className="shrink-0 rounded-full border-2 border-border bg-secondary-background px-2 text-xs leading-5 font-bold tabular">
                  {room.players.length} / {room.settings.maxPlayers}
                </span>
                <Activity feed={feed} />
              </header>
              <div className="p-3 sm:p-4">
                {room.settings.mode === "team_battle" && room.teams ? (
                  <TeamBoard room={room} meId={meId} user={user} onSwitch={onSwitch} switching={switching} />
                ) : (
                  <PlayerGrid players={room.players} meId={meId} user={user} maxPlayers={room.settings.maxPlayers} />
                )}
                {room.players.length === 1 && (
                  <p className="mt-4 text-center text-sm font-semibold text-foreground/60">
                    {isHost ? "Share the code. Friends join from any phone or laptop, no account needed." : "You're the first one here."}
                  </p>
                )}
              </div>
            </motion.section>

            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.15 }}>
              {isHost ? (
                <HostSettings settings={room.settings} playerCount={room.players.length} busy={busy} onChange={change} />
              ) : (
                <ModeCard settings={room.settings} quizTitle={room.quizTitle} totalQuestions={room.totalQuestions} />
              )}
            </motion.div>
          </main>

          <StartBar room={room} isHost={isHost} starting={starting} onStart={onStart} />
        </>
      )}

      <AnimatePresence>{counting && <Countdown onDone={() => setCounting(false)} />}</AnimatePresence>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent className="bg-surface">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold">{inGame ? "Leave mid-game?" : "Leave your own room?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {inGame
                ? `Your score so far stays on the board, but you'll stop answering.${isHost && others > 0 ? " Someone else takes over as host." : ""}`
                : `${others === 1 ? "The other player" : `The ${others} other players`} stay in the lobby, and the longest-waiting one becomes the host.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{inGame ? "Keep playing" : "Stay"}</AlertDialogCancel>
            <Button className="bg-tomato font-semibold text-white" onClick={() => leave()}>
              <LogOutIcon /> Leave room
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function LobbySkeleton() {
  return (
    <div aria-busy="true" aria-label="Opening the room" className="mt-3 grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <Skeleton className="h-64 rounded-2xl bg-ink/85" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-[32rem] rounded-2xl" />
    </div>
  )
}

/** `/room/:code`. In the room → lobby. Reloaded tab → reconnect-room. Otherwise → join form. */
export function RoomPage({ code }) {
  const { user, token, status } = useAuth()
  const { room, connection, feed, game, notice } = useRoom()
  const inRoom = room?.roomCode === code
  const [attempt, setAttempt] = useState(() => (!inRoom && savedRoomCode() === code ? "trying" : "none"))
  const [rejoinError, setRejoinError] = useState(null)

  useEffect(() => {
    document.title = `Room ${code} · CramRumble`
  }, [code])

  // A reload keeps the tab's playerId: try to slip back in within the 60s grace period.
  useEffect(() => {
    if (attempt !== "trying" || status === "checking") return
    let cancelled = false
    reconnectRoom({ token, roomCode: code })
      .then(() => !cancelled && setAttempt("done"))
      .catch((err) => {
        if (cancelled) return
        setRejoinError(err)
        setAttempt("failed")
      })
    return () => {
      cancelled = true
    }
  }, [attempt, status, token, code])

  useEffect(() => {
    if (!notice) return
    if (notice.kind === "host") toast.add({ title: "You're the host now", description: "The previous host left. Settings and Start are yours.", type: "info" })
    if (notice.kind === "error") toast.add({ title: "Room problem", description: roomError(notice.error), type: "error" })
    clearNotice()
  }, [notice])

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[84rem] px-3 pb-6 sm:px-5">
      {inRoom ? (
        <Lobby room={room} connection={connection} feed={feed} game={game} user={user} />
      ) : attempt === "trying" ? (
        <>
          <Skeleton className="mt-3 h-16 rounded-2xl" />
          <LobbySkeleton />
        </>
      ) : (
        <JoinPanel code={code} lockedCode notice={rejoinError ? roomError(rejoinError) : null} />
      )}
    </div>
  )
}
