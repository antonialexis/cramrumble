import { useEffect } from "react"
import { MotionConfig } from "motion/react"

import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthPage } from "@/components/auth/AuthPage"
import { PageCurtain, useCurtainedPath } from "@/components/transitions/PageCurtain"
import { startInteractions } from "@/components/landing/pointer/interactions"
import { BackgroundField } from "@/components/landing/three/BackgroundField"
import { startVfx } from "@/components/vfx"
import { AuthProvider } from "@/lib/auth"
import { usePreferences } from "@/lib/preferences"
import { DashboardPage } from "@/pages/DashboardPage"
import { JoinPage } from "@/pages/JoinPage"
import { LandingPage } from "@/pages/LandingPage"
import { QuizEditorPage } from "@/pages/QuizEditorPage"
import { RoomPage } from "@/pages/RoomPage"

const AUTH_MODES = { "/login": "login", "/register": "register" }

const DASHBOARD = "/dashboard"
const EDITOR = /^\/quizzes\/(?:new|([^/]+)\/edit)\/?$/
const ROOM = /^\/room\/([A-Za-z0-9]{6})\/?$/
const JOIN = /^\/join(?:\/([A-Za-z0-9]{6}))?\/?$/

/** Which page a path shows, plus its params. */
function match(path) {
  if (AUTH_MODES[path]) return { page: "auth", mode: AUTH_MODES[path] }
  if (path === DASHBOARD) return { page: "dashboard" }
  let m = path.match(EDITOR)
  if (m) return { page: "editor", quizId: m[1] ? decodeURIComponent(m[1]) : null }
  if ((m = path.match(ROOM))) return { page: "room", code: m[1].toUpperCase() }
  if ((m = path.match(JOIN))) return { page: "join", code: (m[1] ?? "").toUpperCase() }
  return { page: "landing" }
}

// Pages of the same "kind" swap in place; changing kind plays the curtain.
const KIND = { auth: "auth", landing: "landing", dashboard: "app", editor: "app", room: "play", join: "play" }
const pageKind = (path) => KIND[match(path).page]

function Routes() {
  const { path, curtain } = useCurtainedPath(pageKind)
  const r = match(path)
  return (
    <>
      {r.page === "auth" ? (
        <AuthPage mode={r.mode} />
      ) : r.page === "dashboard" ? (
        <DashboardPage />
      ) : r.page === "editor" ? (
        <QuizEditorPage quizId={r.quizId} />
      ) : r.page === "room" ? (
        <RoomPage key={r.code} code={r.code} />
      ) : r.page === "join" ? (
        <JoinPage code={r.code} />
      ) : (
        <LandingPage />
      )}
      <PageCurtain {...curtain} />
    </>
  )
}

function App() {
  const [{ motion, effects, reducedMotion, resolvedTheme }] = usePreferences()
  useEffect(() => startInteractions(), [])
  // Button effects follow Settings, and never run with reduced motion.
  useEffect(() => (effects && !reducedMotion ? startVfx() : undefined), [effects, reducedMotion])

  return (
    <MotionConfig reducedMotion={motion === "reduce" ? "always" : motion === "full" ? "never" : "user"}>
    <Toaster>
      <TooltipProvider delay={200}>
        <AuthProvider>
          <BackgroundField key={`${resolvedTheme}-${reducedMotion}`} theme={resolvedTheme} />
          <Routes />
        </AuthProvider>
      </TooltipProvider>
    </Toaster>
    </MotionConfig>
  )
}

export default App
