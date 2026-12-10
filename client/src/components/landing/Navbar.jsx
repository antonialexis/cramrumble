import { useEffect, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { LogOutIcon, MenuIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useAuth } from "@/lib/auth"
import { Link, navigate } from "@/lib/router"
import { cn } from "@/lib/utils"

import { Logo } from "./Logo"
import { EASE_OUT } from "./motion-tokens"
import { ScrollProgress } from "./scroll/ScrollProgress"

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#modes", label: "Game modes" },
  { href: "#powerups", label: "Power-ups" },
  { href: "#play", label: "Try a round" },
  { href: "#faq", label: "FAQ" },
]

export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const reduce = useReducedMotion()
  const { user, status, logout } = useAuth()
  const authed = status === "authed" && user

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <motion.header
      initial={reduce ? false : { y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 }}
      className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4"
    >
      <nav
        aria-label="Main"
        className={cn(
          "relative mx-auto flex max-w-6xl items-center justify-between gap-4 overflow-hidden rounded-[14px] border-2 border-border bg-cream px-3 py-2 transition-[box-shadow,transform] duration-300 ease-(--ease-out-strong) sm:px-4",
          scrolled ? "shadow-brutal-lg" : "shadow-shadow",
        )}
      >
        <ScrollProgress className="absolute inset-x-0 bottom-0" />
        <a href="#top" className="rounded-base" aria-label="CramRumble home">
          <Logo />
        </a>

        <ul className="hidden items-center gap-1 xl:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="rounded-base border-2 border-transparent px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 hover:border-border hover:bg-lime"
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          {authed ? (
            <>
              <span className="hidden max-w-40 truncate rounded-full border-2 border-border bg-lime px-3 py-1 text-sm font-bold sm:inline-block">
                @{user.username}
              </span>
              <Button variant="neutral" className="hidden sm:inline-flex" onClick={logout}>
                <LogOutIcon /> Log out
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="neutral"
                className="hidden sm:inline-flex"
                render={<Link to="/login" />}
                nativeButton={false}
              >
                Log in
              </Button>
              <Button className="hidden sm:inline-flex" render={<Link to="/register" />} nativeButton={false}>
                Start cramming
              </Button>
            </>
          )}

          <Sheet>
            <SheetTrigger
              render={<Button variant="neutral" size="icon" className="xl:hidden" aria-label="Open menu" />}
            >
              <MenuIcon />
            </SheetTrigger>
            <SheetContent side="right" className="overflow-y-auto overscroll-contain bg-cream">
              <SheetHeader>
                <SheetTitle>
                  <Logo />
                </SheetTitle>
                <SheetDescription>Turn notes into a live quiz battle.</SheetDescription>
              </SheetHeader>
              <ul className="flex flex-col gap-2 px-4">
                {LINKS.map((l) => (
                  <li key={l.href}>
                    <SheetClose
                      nativeButton={false}
                      render={
                        <a
                          href={l.href}
                          className="block rounded-base border-2 border-border bg-secondary-background px-4 py-3 text-lg font-bold shadow-shadow transition-[transform,box-shadow] duration-150 active:translate-x-1 active:translate-y-1 active:shadow-none"
                        />
                      }
                    >
                      {l.label}
                    </SheetClose>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-col gap-3 p-4">
                {authed ? (
                  <>
                    <p className="text-center text-sm font-semibold">
                      Signed in as <span className="font-extrabold">@{user.username}</span>
                    </p>
                    <SheetClose render={<Button variant="neutral" size="lg" onClick={logout} />}>
                      <LogOutIcon /> Log out
                    </SheetClose>
                  </>
                ) : (
                  <>
                    <SheetClose render={<Button size="lg" onClick={() => navigate("/register")} />}>
                      Start cramming
                    </SheetClose>
                    <SheetClose render={<Button variant="neutral" size="lg" onClick={() => navigate("/login")} />}>
                      Log in
                    </SheetClose>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </motion.header>
  )
}
