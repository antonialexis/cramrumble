import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { ArrowRightIcon, EyeIcon, FlameIcon, LightbulbIcon, RefreshCwIcon, TrophyIcon, ZapIcon } from "@/components/icons"
import { EASE_OUT, SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Avatar } from "@/components/room/Players"
import { TEAMS } from "@/components/room/constants"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { toast } from "@/components/ui/toast"
import { nextQuestion, roomError, submitAnswer } from "@/lib/room"
import { cn } from "@/lib/utils"

import { Answers } from "./Answers"
import { POWER_UPS, LETTERS } from "./constants"
import { PowerUpTray } from "./PowerUps"
import { Results } from "./Results"
import { Standings } from "./Standings"
import { Clock, Count, TimerBar } from "./Ticker"

const REVEAL_HOLD_MS = 5000 // SPEC §5.4 B: auto-advance after 5s outside Cram

/** One segment per question: done, current, still to come. */
function Progress({ index, total, phase }) {
  return (
    <ol className="flex min-w-0 flex-1 gap-1" aria-label={`Question ${index + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <li
          key={i}
          className={cn(
            "h-2.5 min-w-1 flex-1 rounded-full border-2 border-border transition-colors duration-300",
            i < index || (i === index && phase !== "question") ? "bg-border" : i === index ? "bg-main" : "bg-surface",
          )}
        />
      ))}
    </ol>
  )
}

function Hud({ room, me, index, phase }) {
  const reduce = useReducedMotion()
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border-2 border-border bg-surface px-3 py-2.5 shadow-shadow sm:px-4">
      <span className="shrink-0 font-display text-sm font-bold tabular">
        {index + 1}
        <span className="text-foreground/45">/{room.totalQuestions}</span>
      </span>
      <Progress index={index} total={room.totalQuestions} phase={phase} />
      {me && (
        <span className="flex shrink-0 items-center gap-2">
          <AnimatePresence>
            {me.streak >= 2 && (
              <motion.span
                key="streak"
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={SPRING_PLAYFUL}
                title={`${me.streak} right in a row`}
                className="inline-flex h-8 items-center gap-1 rounded-full border-2 border-border bg-main px-2 text-xs font-bold text-ink tabular"
              >
                <FlameIcon className="size-3.5" /> {me.streak}
              </motion.span>
            )}
          </AnimatePresence>
          <span className="inline-flex h-8 items-center rounded-full border-2 border-border bg-ink px-3 text-sm font-bold text-main dark:bg-cream dark:text-ink">
            <Count value={me.score} />
          </span>
        </span>
      )}
    </div>
  )
}

/** Red vs Blue: running totals, a tug bar, and who's answering this question. */
function TeamStrip({ room, meId, user }) {
  const reduce = useReducedMotion()
  const red = room.teams?.red.score ?? 0
  const blue = room.teams?.blue.score ?? 0
  const share = red + blue ? red / (red + blue) : 0.5
  const runner = (t) => room.players.find((p) => p.playerId === room.activeTurnPlayerIds?.[t])
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-border bg-surface shadow-shadow">
      <div className="grid grid-cols-2">
        {["red", "blue"].map((t) => {
          const r = runner(t)
          return (
            <div key={t} className={cn("flex min-w-0 items-center gap-2.5 px-3 py-2.5", t === "blue" && "flex-row-reverse text-right")}>
              {r ? <Avatar player={r} me={r.playerId === meId} user={user} className="size-10" /> : <span className="size-10 shrink-0 rounded-lg border-2 border-dashed border-border/40" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-foreground/60">
                  {TEAMS[t].name} · {r ? (r.playerId === meId ? "you're up" : `${r.displayName} running`) : "no runner"}
                </span>
                <Count value={t === "red" ? red : blue} className="font-display text-2xl leading-tight font-bold" />
              </span>
            </div>
          )
        })}
      </div>
      <div className="flex h-3 border-t-2 border-border" aria-hidden="true">
        <motion.div className="h-full bg-tomato" animate={{ flexGrow: share }} transition={reduce ? { duration: 0 } : SPRING} style={{ flexBasis: 0 }} />
        <span className="w-0.5 bg-border" />
        <motion.div className="h-full bg-sky" animate={{ flexGrow: 1 - share }} transition={reduce ? { duration: 0 } : SPRING} style={{ flexBasis: 0 }} />
      </div>
    </div>
  )
}

function Dots() {
  const reduce = useReducedMotion()
  return (
    <span aria-hidden="true" className="inline-flex gap-1 align-middle">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-current"
          animate={reduce ? undefined : { y: [0, -3, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
    </span>
  )
}

/** Your result for the round, said once and plainly. */
function Verdict({ reveal, meId, room, question }) {
  const reduce = useReducedMotion()
  const mine = reveal.playerResults.find((r) => r.playerId === meId)
  const spectating = room.activeTurnPlayerIds && !Object.values(room.activeTurnPlayerIds).includes(meId)
  const right = question?.options?.[reveal.correctIndex]
  const letter = question ? LETTERS[(question.optionOrder ?? [0, 1, 2, 3]).indexOf(reveal.correctIndex)] : null

  let tone = "bg-secondary-background"
  let title
  let line
  if (spectating && room.teams) {
    const t = room.players.find((p) => p.playerId === meId)?.teamId
    const runner = room.players.find((p) => p.playerId === room.activeTurnPlayerIds?.[t])
    const res = reveal.playerResults.find((r) => r.playerId === runner?.playerId)
    tone = res?.isCorrect ? "bg-lime text-ink" : "bg-secondary-background"
    title = res?.isCorrect ? `${runner?.displayName ?? "Your runner"} got it` : `${runner?.displayName ?? "Your runner"} missed this one`
    line = res?.isCorrect ? `+${res.pointsAwarded} for ${TEAMS[t]?.name ?? "your team"}` : right ? `The answer was ${right}.` : null
  } else if (mine?.isCorrect) {
    tone = "bg-lime text-ink"
    title = "Correct"
    line = mine.streak >= 2 ? `${mine.streak} right in a row` : "Nicely done"
  } else if (mine && mine.selectedIndex != null) {
    tone = "bg-tomato text-white"
    title = "Not this time"
    line = right ? `It was ${letter ? `${letter}, ` : ""}${right}.` : null
  } else {
    title = "Time's up"
    line = right ? `It was ${letter ? `${letter}, ` : ""}${right}.` : "No answer this round."
  }

  return (
    <motion.div
      role="status"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={SPRING}
      className={cn("flex min-w-0 items-center gap-3 rounded-xl border-2 border-border px-4 py-3 shadow-shadow", tone)}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-display text-2xl leading-tight font-bold">{title}</span>
        {line && <span className="block text-sm font-semibold opacity-80">{line}</span>}
      </span>
      {mine?.pointsAwarded > 0 && !spectating && (
        <motion.span
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.6 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...SPRING_PLAYFUL, delay: 0.2 }}
          className="shrink-0 font-display text-3xl font-bold tabular"
        >
          +{mine.pointsAwarded}
        </motion.span>
      )}
    </motion.div>
  )
}

/** What happens next: the 5s hold outside Cram, the host's button in Cram. */
function NextBar({ room, isHost, reveal, hostName }) {
  const reduce = useReducedMotion()
  const [busy, setBusy] = useState(false)
  const cram = room.settings.mode === "cram"
  const last = reveal.isLastQuestion
  const go = async () => {
    setBusy(true)
    try {
      await nextQuestion("advance")
    } catch (err) {
      toast.add({ title: "Couldn't move on", description: roomError(err), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      {cram ? (
        <p className="min-w-0 flex-1 text-sm font-semibold text-foreground/70">
          {isHost ? "Take a moment with the explanation, then move on." : <>Waiting for {hostName} to move on <Dots /></>}
        </p>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="mb-1.5 text-sm font-semibold text-foreground/70">{last ? "Final standings coming up" : "Next question coming up"}</p>
          <div className="h-2 overflow-hidden rounded-full border-2 border-border bg-surface" aria-hidden="true">
            <motion.div
              key={reveal.questionId}
              className="h-full origin-left bg-border"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: reduce ? 0 : REVEAL_HOLD_MS / 1000, ease: "linear" }}
            />
          </div>
        </div>
      )}
      {isHost && (
        <Button className="h-11 shrink-0 bg-ink px-4 font-semibold text-main" disabled={busy} onClick={go}>
          {busy ? <RefreshCwIcon className="animate-spin" /> : last ? <TrophyIcon /> : <ArrowRightIcon />}
          {last ? "See results" : cram ? "Next question" : "Next now"}
        </Button>
      )}
    </div>
  )
}

/** The status line under the answers while a question is open. */
function QuestionStatus({ room, game, isHost, meId }) {
  const [busy, setBusy] = useState(false)
  const q = game.question
  const answered = game.myAnswer != null
  const cram = room.settings.mode === "cram"
  const connected = room.players.filter((p) => p.connected)
  const waitingIds = room.activeTurnPlayerIds ? Object.values(room.activeTurnPlayerIds).filter(Boolean) : connected.map((p) => p.playerId)
  const done = room.players.filter((p) => p.hasAnswered && waitingIds.includes(p.playerId)).length
  const left = Math.max(0, waitingIds.length - done)
  const myTeam = room.players.find((p) => p.playerId === meId)?.teamId
  const runner = myTeam ? room.players.find((p) => p.playerId === room.activeTurnPlayerIds?.[myTeam]) : null

  const reveal = async () => {
    setBusy(true)
    try {
      await nextQuestion("reveal")
    } catch (err) {
      toast.add({ title: "Couldn't reveal", description: roomError(err), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  let text
  if (!q.canAnswer && runner) text = <>{runner.displayName} is answering for {TEAMS[myTeam].name}. Watch their pick land.</>
  else if (!q.canAnswer) text = "You're watching this one."
  else if (answered) text = left ? <>Locked in. Waiting on {left} more <Dots /></> : "Locked in."
  else
    text = (
      <>
        Pick an answer
        <span className="hidden sm:inline">
          {" "}
          · press <Kbd>1</Kbd>–<Kbd>4</Kbd>
        </span>
      </>
    )

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <p aria-live="polite" className="min-w-0 flex-1 text-sm font-semibold text-foreground/70">
        {text}
      </p>
      {cram && isHost && (
        <Button variant="neutral" className="h-10 shrink-0 font-semibold" disabled={busy} onClick={reveal}>
          <EyeIcon /> Reveal answer
        </Button>
      )}
    </div>
  )
}

/** The question card: clock, prompt, answers, then the reveal in place. */
function Stage({ room, game, me, meId, isHost, onPick }) {
  const reduce = useReducedMotion()
  const q = game.question
  const reveal = game.reveal
  const phase = room.phase
  const party = room.settings.mode === "party"
  const host = room.players.find((p) => p.playerId === room.hostPlayerId)

  if (!q && reveal) {
    // Reloaded during a reveal: the snapshot has no question text, only the outcome.
    return (
      <section className="@container/stage flex flex-col gap-4 rounded-2xl border-2 border-border bg-surface p-4 shadow-brutal-lg sm:p-6">
        <Verdict reveal={reveal} meId={meId} room={room} question={null} />
        {reveal.explanation && <Explanation text={reveal.explanation} />}
        <NextBar room={room} isHost={isHost} reveal={reveal} hostName={host?.displayName ?? "the host"} />
      </section>
    )
  }
  if (!q) return null

  return (
    <motion.section
      key={q.questionId}
      aria-labelledby="question-prompt"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, rotate: -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
      className="@container/stage overflow-hidden rounded-2xl border-2 border-border bg-surface shadow-brutal-lg"
    >
      <TimerBar endsAt={q.endsAt} totalSec={room.settings.timeLimitSec} frozen={phase !== "question"} className="border-b-2 border-border" />
      <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="rounded-full border-2 border-border bg-main px-2.5 text-xs leading-6 font-bold text-ink tabular">
            Q{q.index + 1}
          </span>
          {q.topic && <span className="max-w-[14rem] truncate rounded-full border-2 border-border bg-secondary-background px-2.5 text-xs leading-6 font-bold">{q.topic}</span>}
          {q.doublePointsActive && phase === "question" && (
            <motion.span
              initial={reduce ? false : { scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_PLAYFUL}
              className="inline-flex items-center gap-1 rounded-full border-2 border-border bg-periwinkle px-2.5 text-xs leading-6 font-bold text-ink"
            >
              <ZapIcon className="size-3.5" /> 2× points
            </motion.span>
          )}
          <span className="ml-auto">{phase === "question" && <Clock endsAt={q.endsAt} />}</span>
        </div>

        <h2 id="question-prompt" className="font-display text-2xl leading-tight font-bold text-balance @min-[36rem]/stage:text-3xl @min-[52rem]/stage:text-4xl">
          {q.prompt}
        </h2>

        <Answers
          options={q.options}
          optionOrder={q.optionOrder}
          eliminated={q.eliminatedIndices}
          myAnswer={game.myAnswer}
          canAnswer={q.canAnswer && phase === "question"}
          reveal={reveal}
          onPick={onPick}
        />

        <AnimatePresence mode="wait" initial={false}>
          {reveal ? (
            <motion.div
              key="reveal"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="flex flex-col gap-3"
            >
              <Verdict reveal={reveal} meId={meId} room={room} question={q} />
              {reveal.explanation && <Explanation text={reveal.explanation} />}
              <NextBar room={room} isHost={isHost} reveal={reveal} hostName={host?.displayName ?? "the host"} />
            </motion.div>
          ) : (
            <motion.div key="status" exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-col gap-3">
              <QuestionStatus room={room} game={game} isHost={isHost} meId={meId} />
              {party && me && (
                <div className="border-t-2 border-border/10 pt-3">
                  <PowerUpTray powerUps={me.powerUps} players={room.players} meId={meId} answered={game.myAnswer != null} live={phase === "question"} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  )
}

function Explanation({ text }) {
  return (
    <div className="flex gap-3 rounded-xl border-2 border-border bg-secondary-background p-3.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border bg-main text-ink">
        <LightbulbIcon className="size-4" />
      </span>
      <p className="min-w-0 text-[15px] leading-relaxed font-medium">{text}</p>
    </div>
  )
}

/** Toasts for moments that happen to you: a power-up earned, your answers scrambled, points stolen, your turn. */
function useMoments(moment) {
  const seen = useRef(moment?.id ?? 0)
  useEffect(() => {
    if (!moment || moment.id <= seen.current) return
    seen.current = moment.id
    if (moment.kind === "earned") {
      const meta = POWER_UPS[moment.powerUp]
      toast.add({ title: `Power-up earned: ${meta?.label ?? moment.powerUp}`, description: meta?.blurb, type: "success" })
    }
    if (moment.kind === "scrambled") toast.add({ title: `${moment.by} scrambled your answers`, description: "Same answers, new spots. Read before you tap.", type: "info" })
    if (moment.kind === "robbed") toast.add({ title: `${moment.by} stole ${moment.points} points`, type: "error" })
    if (moment.kind === "your-turn") toast.add({ title: "You're up", description: "Your teammate dropped out, so this question is yours.", type: "info" })
  }, [moment])
}

const pick = (index) => {
  submitAnswer(index).catch((err) => toast.add({ title: "Answer not sent", description: roomError(err), type: "error" }))
}

export function GameScreen({ room, game, user, meId, onLeave }) {
  const me = room.players.find((p) => p.playerId === meId)
  const isHost = room.hostPlayerId === meId
  const phase = room.phase
  const q = game.question
  useMoments(game.moment)

  // 1–4 or A–D pick by position on screen, so a scrambled board still matches what you see.
  useEffect(() => {
    if (phase !== "question" || !q?.canAnswer || game.myAnswer != null) return
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, [contenteditable]")) return
      const pos = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase())
      if (pos < 0 || e.key.length !== 1) return
      const index = (q.optionOrder ?? [0, 1, 2, 3])[pos]
      if (q.eliminatedIndices?.includes(index)) return
      e.preventDefault()
      pick(index)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [phase, q, game.myAnswer])

  if (phase === "finished") return <Results room={room} final={game.final} meId={meId} user={user} onLeave={onLeave} />

  const index = Math.max(0, room.currentQuestionIndex)
  return (
    <main id="main" className="mt-3 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Hud room={room} me={me} index={index} phase={phase} />
        {room.settings.mode === "team_battle" && room.teams && <TeamStrip room={room} meId={meId} user={user} />}
        <Stage room={room} game={game} me={me} meId={meId} isHost={isHost} onPick={pick} />
        {phase === "reveal" && <Standings room={room} meId={meId} user={user} phase={phase} limit={5} className="lg:hidden" />}
      </div>
      <aside className="sticky top-[5.75rem] hidden lg:block">
        <Standings room={room} meId={meId} user={user} phase={phase} />
      </aside>
    </main>
  )
}
