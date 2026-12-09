import { useEffect } from "react"

import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Faq } from "@/components/landing/Faq"
import { FinalCta } from "@/components/landing/FinalCta"
import { Footer } from "@/components/landing/Footer"
import { Hero } from "@/components/landing/Hero"
import { HowItWorks } from "@/components/landing/HowItWorks"
import { Insights } from "@/components/landing/Insights"
import { Modes } from "@/components/landing/Modes"
import { Navbar } from "@/components/landing/Navbar"
import { PowerUps } from "@/components/landing/PowerUps"
import { TryIt } from "@/components/landing/TryIt"
import { ChapterCard } from "@/components/landing/chapters/ChapterCard"
import { CHAPTERS } from "@/components/landing/chapters/chapters"
import { startInteractions } from "@/components/landing/pointer/interactions"
import { BackgroundField } from "@/components/landing/three/BackgroundField"

function App() {
  useEffect(() => startInteractions(), [])

  return (
    <Toaster>
      <TooltipProvider delay={200}>
        <a
          href="#main"
          className="sr-only z-50 rounded-base border-2 border-border bg-main px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        <BackgroundField />
        <Navbar />
        <main id="main" className="overflow-x-clip">
          <Hero />
          <ChapterCard chapter={CHAPTERS[0]} />
          <HowItWorks />
          <ChapterCard chapter={CHAPTERS[1]} />
          <Modes />
          <PowerUps />
          <ChapterCard chapter={CHAPTERS[2]} />
          <TryIt />
          <ChapterCard chapter={CHAPTERS[3]} />
          <Insights />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
      </TooltipProvider>
    </Toaster>
  )
}

export default App
