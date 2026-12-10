import { useEffect } from "react"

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

export function LandingPage() {
  useEffect(() => {
    document.title = "CramRumble — turn your notes into a live quiz battle"
    // Arriving from another page with a hash (e.g. "/#top"): jump to it once laid out.
    const id = window.location.hash.slice(1)
    if (!id) return
    const raf = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }))
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-base border-2 border-border bg-main px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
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
    </>
  )
}
