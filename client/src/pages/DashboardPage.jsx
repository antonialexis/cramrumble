import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { MenuIcon, PlusIcon, RefreshCwIcon, TicketIcon } from "@/components/icons"

import { AvatarDialog } from "@/components/account/AvatarDialog"
import { ProfileButton } from "@/components/account/ProfileMenu"
import { SettingsDialog } from "@/components/account/SettingsDialog"
import { SupportDialog } from "@/components/account/SupportDialog"
import { UpdatesButton } from "@/components/account/UpdatesButton"
import { CreateQuizDialog, HostDialog, JoinDialog } from "@/components/dashboard/Dialogs"
import { buildUpdates, greeting } from "@/components/dashboard/format"
import { HeroBanner, MatchStrip } from "@/components/dashboard/Overview"
import { computeBadges } from "@/components/dashboard/badges"
import { BadgesPanel, LeaderboardPanel } from "@/components/dashboard/Compete"
import { NotesPanel, ResultsPanel, WeakTopicsPanel } from "@/components/dashboard/Progress"
import { QuizLibrary } from "@/components/dashboard/QuizLibrary"
import { RailToggle, SidebarPanel } from "@/components/dashboard/Sidebar"
import { errorCopy, useDashboardData } from "@/components/dashboard/useDashboardData"
import { Logo, LogoMark } from "@/components/landing/Logo"
import { EASE_OUT, SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { useAuth } from "@/lib/auth"
import { Link, navigate } from "@/lib/router"

const SECTIONS = ["overview", "quizzes", "notes", "results", "weak-topics", "leaderboard", "badges"]
const SEEN_KEY = "cramrumble.updates.seen"
const RAIL_KEY = "cramrumble.rail.collapsed"
const RAIL_OPEN = "16.5rem"
const RAIL_SHUT = "4.75rem"

function readCollapsed() {
  try {
    const saved = localStorage.getItem(RAIL_KEY)
    if (saved !== null) return saved === "1"
  } catch {
    /* storage blocked */
  }
  // Tablets and small laptops start with the icon rail so the content keeps its room.
  return window.innerWidth < 1280
}
const dateLine = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" })

function readSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"))
  } catch {
    return new Set()
  }
}

/** Highlights the sidebar entry for the section under the reading line. */
function useScrollSpy(ready) {
  const [active, setActive] = useState("overview")
  useEffect(() => {
    if (!ready) return
    const els = SECTIONS.map((id) => document.getElementById(id)).filter(Boolean)
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (hit) setActive(hit.target.id)
      },
      { rootMargin: "-30% 0px -60% 0px" },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [ready])
  return [active, setActive]
}

function TopBar({ user, onMenu, onAction, updates, onSeen, account }) {
  const reduce = useReducedMotion()
  const [now] = useState(() => new Date())
  return (
    <motion.header
      initial={reduce ? false : { y: -24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.15 }}
      className="flex min-w-0 items-center gap-2 rounded-2xl border-2 border-border bg-surface px-2 py-2 shadow-shadow sm:gap-3 sm:px-3"
    >
      <Button variant="neutral" size="icon" className="shrink-0 rail:hidden" aria-label="Open menu" data-vfx="mini" onClick={onMenu}>
        <MenuIcon />
      </Button>
      <Link to="/" aria-label="CramRumble home" className="hidden shrink-0 rounded-base min-[400px]:block rail:hidden" data-no-vfx>
        <LogoMark alt="" className="md:hidden" />
        <Logo alt="" className="hidden h-6 md:inline-flex" sizes="168px" />
      </Link>
      <div className="min-w-0 flex-1 px-1">
        <p className="truncate text-xs font-bold text-foreground/60">
          {greeting(now)}
          <span className="hidden sm:inline"> · {dateLine.format(now)}</span>
        </p>
        <h1 className="truncate text-base leading-tight font-semibold sm:text-xl" title={user.username}>
          {user.username}
        </h1>
      </div>
      <UpdatesButton updates={updates} onSeen={onSeen} />
      <Button
        variant="neutral"
        className="hidden shrink-0 px-3 font-bold min-[400px]:inline-flex"
        aria-label="Join a room"
        onClick={() => onAction("join")}
      >
        <TicketIcon />
        <span className="hidden sm:inline">Join room</span>
      </Button>
      <Button className="shrink-0 px-3 font-semibold" aria-label="New quiz" onClick={() => onAction("upload")}>
        <PlusIcon />
        <span className="hidden min-[440px]:inline">New quiz</span>
      </Button>
      <ProfileButton user={user} className="rail:hidden" {...account} />
    </motion.header>
  )
}

function LoadingBody() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading your dashboard">
      <Skeleton className="h-16 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl bg-ink/85" />
      <div className="grid grid-cols-4 gap-2 sm:gap-3 @min-[52rem]/main:grid-cols-8">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl sm:h-28" />
        ))}
      </div>
      <div className="grid gap-4 @min-[34rem]/main:grid-cols-2 @min-[68rem]/main:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

function ErrorBody({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border-2 border-border bg-surface p-6 shadow-shadow">
      <p className="text-xl font-semibold">Your dashboard didn't load</p>
      <p className="max-w-prose font-medium text-foreground/75">{errorCopy(error)}</p>
      <Button className="font-semibold" onClick={onRetry}>
        <RefreshCwIcon /> Try again
      </Button>
    </div>
  )
}

function Dashboard({ user, token, onLogout }) {
  const reduce = useReducedMotion()
  const data = useDashboardData(token)
  const ready = data.status === "ready"
  const [active, setActive] = useScrollSpy(ready)
  const [sheet, setSheet] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)

  const toggleRail = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(RAIL_KEY, c ? "0" : "1")
      } catch {
        /* storage blocked: the choice lasts for this visit */
      }
      return !c
    })
  }, [])

  // Ctrl/Cmd + B opens and shuts the rail, like most editors.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== "b" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault()
      toggleRail()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggleRail])
  const [dialog, setDialog] = useState({ kind: null, start: null, key: 0 })

  // Ctrl/Cmd + , opens settings, as in most desktop apps.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "," || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      e.preventDefault()
      setDialog((d) => ({ kind: "settings", start: null, key: d.key + 1 }))
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  const [seen, setSeen] = useState(readSeen)

  const updates = useMemo(
    () => buildUpdates(data.recent, data.topics.weakTopics).map((u) => ({ ...u, seen: seen.has(u.id) })),
    [data.recent, data.topics.weakTopics, seen],
  )
  const markSeen = useCallback(() => {
    setSeen(() => {
      const next = new Set(updates.map((u) => u.id))
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...next]))
      } catch {
        /* storage blocked: the badge just resets on reload */
      }
      return next
    })
  }, [updates])

  // An expired token surfaces as UNAUTHORIZED: send them back through login.
  useEffect(() => {
    if (data.error?.code === "UNAUTHORIZED") onLogout({ to: "/login", quiet: true })
  }, [data.error, onLogout])

  const open = (kind, start = null) => setDialog((d) => ({ kind, start, key: d.key + 1 }))
  const close = () => setDialog((d) => ({ ...d, kind: null }))

  const scrollTo = (id) => {
    setActive(id)
    const behavior = reduce ? "auto" : "smooth"
    if (id === "overview") window.scrollTo({ top: 0, behavior })
    else document.getElementById(id)?.scrollIntoView({ block: "start", behavior })
  }

  const onAction = (kind) => {
    if (kind === "upload" || kind === "paste") open("create", { tab: kind === "upload" ? "file" : "text" })
    else if (kind === "generate") open("create", { tab: data.notes.length ? "saved" : "file" })
    else if (kind === "cram" || kind === "party" || kind === "team_battle") open("host", { mode: kind })
    else if (kind === "host") open("host")
    else if (kind === "join") open("join")
    else if (kind === "weak") scrollTo("weak-topics")
  }

  // From the mobile sheet: run the action once it has fully closed and released its
  // scroll lock, otherwise the page scroll snaps back when the lock lets go.
  const afterSheet = useRef(null)
  const fromSheet = (fn) => (arg) => {
    afterSheet.current = () => fn(arg)
    setSheet(false)
  }

  const account = {
    onAvatar: () => open("avatar"),
    onSettings: () => open("settings"),
    onSupport: () => open("support"),
    onLogout: () => onLogout(),
  }

  const sidebarProps = {
    user,
    stats: data.stats,
    weakCount: data.topics.weakTopics.length,
    badgeCount: computeBadges(data.recent, data.stats.played).filter((b) => b.earned).length,
    active,
  }

  const stagger = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : 0.2 } },
  }
  const rise = reduce
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } } }

  return (
    <div className="relative min-h-dvh overflow-x-clip" style={{ "--rail": collapsed ? RAIL_SHUT : RAIL_OPEN }}>
      <a
        href="#main"
        className="sr-only z-50 rounded-base border-2 border-border bg-main px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>

      {/* Docked rail: fixed to the viewport, sized to fit it, never scrolls. */}
      <motion.aside
        id="dashboard-rail"
        aria-label="Sidebar"
        initial={reduce ? false : { x: -40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ ...SPRING, delay: 0.05 }}
        className="fixed top-3 bottom-3 left-3 z-40 hidden w-(--rail) transition-[width] duration-[380ms] ease-(--ease-out-strong) motion-reduce:transition-none rail:block"
      >
        <div className="h-full overflow-hidden rounded-2xl border-2 border-border bg-surface p-3 shadow-brutal-lg shorter:py-2.5">
          <SidebarPanel
            mode="rail"
            collapsed={collapsed}
            {...sidebarProps}
            onSelect={scrollTo}
            onAction={onAction}
            {...account}
          />
        </div>
        <RailToggle collapsed={collapsed} onToggle={toggleRail} controls="dashboard-rail" />
      </motion.aside>

      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        onOpenChangeComplete={(isOpen) => {
          if (isOpen) return
          const run = afterSheet.current
          afterSheet.current = null
          run?.()
        }}
      >
        <SheetContent
          side="left"
          className="no-scrollbar w-[min(18rem,calc(100vw-3rem))] overflow-y-auto overscroll-contain rounded-r-[22px] bg-surface p-3 sm:max-w-none"
        >
          <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
          <SheetDescription className="sr-only">Your stats, library and account.</SheetDescription>
          <SidebarPanel
            mode="drawer"
            {...sidebarProps}
            onSelect={fromSheet(scrollTo)}
            onAction={fromSheet(onAction)}
            onAvatar={fromSheet(account.onAvatar)}
            onSettings={fromSheet(account.onSettings)}
            onSupport={fromSheet(account.onSupport)}
            onLogout={() => {
              setSheet(false)
              onLogout()
            }}
          />
        </SheetContent>
      </Sheet>

      {/* The content column slides in step with the rail's width. */}
      <div className="min-w-0 px-3 pb-16 transition-[padding] duration-[380ms] ease-(--ease-out-strong) motion-reduce:transition-none sm:px-5 rail:pr-6 rail:pl-[calc(var(--rail)+2.25rem)]">
        <div className="sticky top-0 z-30 pt-3 pb-2 before:pointer-events-none before:absolute before:-inset-x-6 before:top-0 before:-z-10 before:h-full before:bg-saffron">
          <TopBar user={user} onMenu={() => setSheet(true)} onAction={onAction} updates={updates} onSeen={markSeen} account={account} />
        </div>

        <main id="main" className="@container/main mt-3">
          {data.status === "loading" && <LoadingBody />}
          {data.status === "error" && data.error?.code !== "UNAUTHORIZED" && (
            <ErrorBody error={data.error} onRetry={data.reload} />
          )}
          {ready && (
            <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-6 sm:gap-8">
              <motion.div variants={rise} id="overview" className="flex scroll-mt-28 flex-col gap-5">
                <MatchStrip recent={data.recent} />
                <HeroBanner user={user} weakest={data.topics.weakTopics[0]} onAction={onAction} />
              </motion.div>
              <motion.div variants={rise}>
                <QuizLibrary
                  quizzes={data.quizzes}
                  notes={data.notes}
                  freshId={data.freshId}
                  onCreate={() => onAction("upload")}
                  onHost={(quiz) => open("host", { quizId: quiz._id })}
                  onRemove={data.removeQuiz}
                />
              </motion.div>
              <motion.div variants={rise}>
                <NotesPanel
                  notes={data.notes}
                  onUpload={() => onAction("upload")}
                  onGenerate={(note) => open("create", { note })}
                  onRemove={data.removeNote}
                />
              </motion.div>
              <motion.div variants={rise} className="grid items-start gap-6 @min-[62rem]/main:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                <ResultsPanel
                  results={data.results}
                  recent={data.recent}
                  page={data.resultsPage}
                  pages={data.resultsPages}
                  mode={data.mode}
                  loading={data.resultsLoading}
                  onFilter={data.filterResults}
                />
                <WeakTopicsPanel topics={data.topics} />
              </motion.div>
              <motion.div variants={rise} className="grid items-start gap-6 @min-[62rem]/main:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <LeaderboardPanel token={token} user={user} recent={data.recent} onHost={() => onAction("host")} />
                <BadgesPanel recent={data.recent} total={data.stats.played} />
              </motion.div>
            </motion.div>
          )}
        </main>
      </div>

      <CreateQuizDialog
        key={`create-${dialog.key}`}
        open={dialog.kind === "create"}
        onOpenChange={(o) => !o && close()}
        start={dialog.start}
        token={token}
        notes={data.notes}
        onNoteCreated={data.addNote}
        onQuizCreated={data.addQuiz}
      />
      <HostDialog
        key={`host-${dialog.key}`}
        open={dialog.kind === "host"}
        onOpenChange={(o) => !o && close()}
        start={dialog.start}
        quizzes={data.quizzes}
        onNeedQuiz={() => open("create", { tab: "file" })}
      />
      <JoinDialog key={`join-${dialog.key}`} open={dialog.kind === "join"} onOpenChange={(o) => !o && close()} />
      <AvatarDialog open={dialog.kind === "avatar"} onOpenChange={(o) => !o && close()} user={user} />
      <SupportDialog open={dialog.kind === "support"} onOpenChange={(o) => !o && close()} user={user} />
      <SettingsDialog
        open={dialog.kind === "settings"}
        onOpenChange={(o) => !o && close()}
        user={user}
        onAvatar={() => open("avatar")}
      />
    </div>
  )
}

/** Signed-in home. Guests are sent to log in; the shell waits while the token is checked. */
export function DashboardPage() {
  const { user, token, status, logout } = useAuth()
  const leaving = useRef(false)

  useEffect(() => {
    document.title = "Dashboard · CramRumble"
  }, [])

  useEffect(() => {
    if (status === "guest" && !leaving.current) navigate("/login", { replace: true })
  }, [status])

  const onLogout = useCallback(
    ({ to = "/", quiet = false } = {}) => {
      leaving.current = true
      navigate(to)
      logout()
      if (!quiet) toast.add({ title: "Logged out", description: "See you at the next cram session.", type: "success" })
    },
    [logout],
  )

  if (status !== "authed" || !user)
    return (
      <div className="min-h-dvh px-3 pt-3 sm:px-5 rail:pr-6 rail:pl-[calc(16.5rem+2.25rem)]">
        <Skeleton className="fixed top-3 bottom-3 left-3 hidden w-[16.5rem] rounded-2xl rail:block" />
        <div className="@container/main">
          <LoadingBody />
        </div>
      </div>
    )

  return <Dashboard user={user} token={token} onLogout={onLogout} />
}
