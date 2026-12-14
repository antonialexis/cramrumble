import { useEffect, useMemo, useState } from "react"
import { motion, useReducedMotion } from "motion/react"

import { UserAvatar } from "@/components/account/UserAvatar"
import { Segmented } from "@/components/account/Segmented"
import { BarChartIcon, CheckIcon, LockIcon, RadioTowerIcon, TrophyIcon } from "@/components/icons"
import { EASE_OUT } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { fetchResult } from "@/lib/api"
import { avatarSrc } from "@/lib/avatar"
import { cn } from "@/lib/utils"

import { computeBadges } from "./badges"
import { formatNumber } from "./format"
import { Panel, PanelEmpty } from "./Progress"

/* ---------- Leaderboard (§4.5 GET /api/results/:id for each recent match) ---------- */

/** Full records (every player) for the newest matches. Failed ones are skipped. */
function useMatchDetails(token, recent) {
  const ids = recent.map((r) => r._id).join(",")
  const [state, setState] = useState({ ids: null, results: [], failed: false })

  useEffect(() => {
    if (!ids) return
    let off = false
    Promise.allSettled(ids.split(",").map((id) => fetchResult(token, id))).then((settled) => {
      if (off) return
      const results = settled.filter((x) => x.status === "fulfilled").map((x) => x.value.result)
      setState({ ids, results, failed: results.length === 0 })
    })
    return () => {
      off = true
    }
  }, [token, ids])

  if (!ids) return { status: "ready", results: [] }
  if (state.ids !== ids) return { status: "loading", results: [] }
  return { status: state.failed ? "error" : "ready", results: state.results }
}

const SORTS = [
  { value: "score", label: "Points" },
  { value: "wins", label: "Wins" },
  { value: "accuracy", label: "Accuracy" },
]
const VALUE = {
  score: (r) => formatNumber(r.score),
  wins: (r) => `${r.wins} ${r.wins === 1 ? "win" : "wins"}`,
  accuracy: (r) => `${r.accuracy}%`,
}
const TOP = 8

function standings(results, me) {
  const rows = new Map()
  for (const r of results) {
    for (const p of r.players) {
      const mine = p.userId != null && p.userId === me._id
      const key = p.userId ? `u:${p.userId}` : `g:${p.displayName.trim().toLowerCase()}`
      const row = rows.get(key) ?? { key, name: mine ? me.username : p.displayName, me: mine, matches: 0, wins: 0, score: 0, correct: 0, answered: 0 }
      row.matches += 1
      row.wins += p.rank === 1 ? 1 : 0
      row.score += p.score
      row.correct += p.correctCount
      row.answered += p.totalAnswered
      rows.set(key, row)
    }
  }
  return [...rows.values()].map((r) => ({
    ...r,
    accuracy: r.answered ? Math.round((r.correct / r.answered) * 1000) / 10 : 0,
  }))
}

function Face({ row, user }) {
  const src = useMemo(() => (row.me ? null : avatarSrc({ seed: row.name, motion: false })), [row.me, row.name])
  if (row.me) return <UserAvatar user={user} className="size-9 rounded-lg" />
  return (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-border bg-periwinkle">
      <img src={src} alt="" draggable={false} className="size-full object-cover" />
    </span>
  )
}

function StandingRow({ row, place, sort, user, i, reduce }) {
  const podium = ["bg-main", "bg-sky", "bg-lime"][place - 1]
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: EASE_OUT, delay: reduce ? 0 : Math.min(i, 8) * 0.03 }}
      className={cn(
        "grid grid-cols-[2rem_auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 sm:px-5",
        row.me && "bg-main/15 dark:bg-main/10",
      )}
      aria-current={row.me ? "true" : undefined}
    >
      <span
        className={cn(
          "grid size-8 place-items-center rounded-md border-2 border-border text-sm font-bold tabular",
          podium ? cn(podium, "text-ink") : "bg-secondary-background",
        )}
        aria-label={`Place ${place}`}
      >
        {place === 1 ? <TrophyIcon className="size-4" /> : place}
      </span>
      <Face row={row} user={user} />
      <div className="min-w-0">
        <p className="flex min-w-0 items-center gap-1.5 font-semibold">
          <span className="truncate">{row.me ? `@${row.name}` : row.name}</span>
          {row.me && (
            <span className="shrink-0 rounded-full border-2 border-border bg-main px-1.5 text-[0.65rem] leading-4 font-bold text-ink uppercase">
              You
            </span>
          )}
        </p>
        <p className="text-xs text-muted">
          {row.matches} {row.matches === 1 ? "match" : "matches"} · {row.wins} {row.wins === 1 ? "win" : "wins"}
        </p>
      </div>
      <p className="text-right font-bold tabular">{VALUE[sort](row)}</p>
    </motion.li>
  )
}

export function LeaderboardPanel({ token, user, recent, onHost }) {
  const reduce = useReducedMotion()
  const [sort, setSort] = useState("score")
  const details = useMatchDetails(token, recent)

  const ranked = useMemo(() => {
    const rows = standings(details.results, user)
    const key = { score: (r) => r.score, wins: (r) => r.wins * 1e9 + r.score, accuracy: (r) => r.accuracy * 1e9 + r.answered }[sort]
    return rows.sort((a, b) => key(b) - key(a))
  }, [details.results, user, sort])

  const myPlace = ranked.findIndex((r) => r.me) + 1
  const top = ranked.slice(0, TOP)

  return (
    <Panel
      id="leaderboard"
      title="Leaderboard"
      icon={BarChartIcon}
      tone="bg-sky"
      action={ranked.length > 1 && <Segmented size="sm" label="Rank by" value={sort} onChange={setSort} options={SORTS} className="w-full min-[420px]:w-64" />}
    >
      {details.status === "loading" ? (
        <ul aria-busy="true" className="divide-y-2 divide-border/15">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span className="size-8 animate-pulse rounded-md bg-foreground/10" />
              <span className="size-9 animate-pulse rounded-lg bg-foreground/10" />
              <span className="h-3 flex-1 animate-pulse rounded bg-foreground/10" />
            </li>
          ))}
        </ul>
      ) : details.status === "error" ? (
        <PanelEmpty icon={BarChartIcon} title="Couldn't load the standings">
          Your match records didn't come through. Refresh the page to try again.
        </PanelEmpty>
      ) : ranked.length < 2 ? (
        <PanelEmpty
          icon={BarChartIcon}
          title={ranked.length ? "No rivals yet" : "No standings yet"}
          action={
            <Button size="sm" className="gap-1.5" onClick={onHost}>
              <RadioTowerIcon className="size-4" /> Host a room
            </Button>
          }
        >
          Play a match with friends and everyone you face shows up here.
        </PanelEmpty>
      ) : (
        <>
          <ol className="divide-y-2 divide-border/15">
            {top.map((row, i) => (
              <StandingRow key={row.key} row={row} place={i + 1} sort={sort} user={user} i={i} reduce={reduce} />
            ))}
            {myPlace > TOP && (
              <>
                <li aria-hidden="true" className="px-5 py-1 text-center text-xs font-bold tracking-widest text-muted">
                  ···
                </li>
                <StandingRow row={ranked[myPlace - 1]} place={myPlace} sort={sort} user={user} i={TOP} reduce={reduce} />
              </>
            )}
          </ol>
          <p className="border-t-2 border-border/15 px-4 py-2.5 text-xs text-muted sm:px-5">
            Everyone you've played in your last {details.results.length} {details.results.length === 1 ? "match" : "matches"}.
          </p>
        </>
      )}
    </Panel>
  )
}

/* ---------- Badges (worked out from §4.5 match summaries) ---------- */

export function BadgesPanel({ recent, total }) {
  const reduce = useReducedMotion()
  const badges = useMemo(() => computeBadges(recent, total), [recent, total])
  const earned = badges.filter((b) => b.earned).length

  return (
    <Panel
      id="badges"
      title="Badges"
      icon={TrophyIcon}
      tone="bg-periwinkle"
      action={
        <span className="rounded-full border-2 border-border bg-secondary-background px-2.5 py-0.5 text-xs font-bold tabular">
          {earned} / {badges.length} earned
        </span>
      }
    >
      <ul className="grid grid-cols-1 gap-3 p-4 min-[420px]:grid-cols-2 sm:p-5">
        {badges.map((b, i) => (
          <motion.li
            key={b.id}
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.26, ease: EASE_OUT, delay: reduce ? 0 : i * 0.03 }}
            data-snap-host
            className={cn(
              "flex min-w-0 gap-3 rounded-xl border-2 border-border p-3 transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong)",
              b.earned ? "bg-background shadow-shadow hover:-translate-y-0.5" : "bg-secondary-background",
            )}
          >
            <span
              className={cn(
                "relative grid size-11 shrink-0 place-items-center rounded-lg border-2 border-border",
                b.earned ? cn(b.tone, "text-ink shadow-brutal-sm") : "bg-background text-foreground/45",
              )}
            >
              <b.icon className="size-5" />
              {!b.earned && (
                <span className="absolute -right-1.5 -bottom-1.5 grid size-5 place-items-center rounded-full border-2 border-border bg-background">
                  <LockIcon className="size-2.5" strokeWidth={3} />
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("flex items-center gap-1.5 text-sm font-bold", !b.earned && "text-foreground/70")}>
                <span className="truncate">{b.label}</span>
                {b.earned && <CheckIcon className="size-3.5 shrink-0 text-grass" strokeWidth={3} />}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-muted">{b.hint}</p>
              {!b.earned && b.goal > 1 && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full border border-border bg-background">
                    <span className="block h-full bg-main" style={{ width: `${(b.value / b.goal) * 100}%` }} />
                  </span>
                  <span className="text-[0.7rem] font-bold text-muted tabular">
                    {b.value}/{b.goal}
                  </span>
                </div>
              )}
            </div>
            <span className="sr-only">{b.earned ? "Earned" : `Locked, ${b.value} of ${b.goal}`}</span>
          </motion.li>
        ))}
      </ul>
    </Panel>
  )
}
