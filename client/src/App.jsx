import { useEffect } from "react"

import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthPage } from "@/components/auth/AuthPage"
import { PageCurtain, useCurtainedPath } from "@/components/transitions/PageCurtain"
import { startInteractions } from "@/components/landing/pointer/interactions"
import { BackgroundField } from "@/components/landing/three/BackgroundField"
import { startVfx } from "@/components/vfx"
import { AuthProvider } from "@/lib/auth"
import { LandingPage } from "@/pages/LandingPage"

const AUTH_MODES = { "/login": "login", "/register": "register" }

// Pages of the same "kind" swap in place; changing kind plays the curtain.
const pageKind = (path) => (AUTH_MODES[path] ? "auth" : "landing")

function Routes() {
  const { path, curtain } = useCurtainedPath(pageKind)
  const mode = AUTH_MODES[path]
  return (
    <>
      {mode ? <AuthPage mode={mode} /> : <LandingPage />}
      <PageCurtain {...curtain} />
    </>
  )
}

function App() {
  useEffect(() => startInteractions(), [])
  useEffect(() => startVfx(), [])

  return (
    <Toaster>
      <TooltipProvider delay={200}>
        <AuthProvider>
          <BackgroundField />
          <Routes />
        </AuthProvider>
      </TooltipProvider>
    </Toaster>
  )
}

export default App
