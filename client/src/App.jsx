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
import { LandingPage } from "@/pages/LandingPage"

const AUTH_MODES = { "/login": "login", "/register": "register" }

const DASHBOARD = "/dashboard"

// Pages of the same "kind" swap in place; changing kind plays the curtain.
const pageKind = (path) => (AUTH_MODES[path] ? "auth" : path === DASHBOARD ? "app" : "landing")

function Routes() {
  const { path, curtain } = useCurtainedPath(pageKind)
  const mode = AUTH_MODES[path]
  return (
    <>
      {mode ? <AuthPage mode={mode} /> : path === DASHBOARD ? <DashboardPage /> : <LandingPage />}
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
