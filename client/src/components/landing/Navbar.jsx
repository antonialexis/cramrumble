import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { LayoutDashboardIcon, LogOutIcon, MenuIcon } from "@/components/icons";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { cn } from "@/lib/utils";

import { Logo } from "./Logo";
import { EASE_OUT } from "./motion-tokens";
import { ScrollProgress } from "./scroll/ScrollProgress";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#modes", label: "Game modes" },
  { href: "#powerups", label: "Power-ups" },
  { href: "#play", label: "Try a round" },
  { href: "#faq", label: "FAQ" },
];

/**
 * Full-width bar while the page sits at the top; once you scroll it tucks into
 * the floating card. One CSS transition morphs width, corners, padding, the
 * drop offset and the shadow together, so it is interruptible mid-scroll.
 */
export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const reduce = useReducedMotion();
  const { user, status, logout } = useAuth();
  const authed = status === "authed" && user;

  useEffect(() => {
    // Hysteresis: tuck in past 40px, open back up only near the very top,
    // so small scroll jitters around the threshold never make it flicker.
    const onScroll = () =>
      setScrolled((was) => (was ? window.scrollY > 12 : window.scrollY > 40));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.header
      initial={reduce ? false : { y: -80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.1 }}
      className="fixed inset-x-0 top-0 z-40 flex justify-center"
    >
      <nav
        aria-label="Main"
        data-compact={scrolled || undefined}
        className={cn(
          "relative overflow-hidden border-2 bg-surface",
          "transition-[width,border-radius,padding,translate,box-shadow,border-color] duration-[400ms] ease-(--ease-out-strong) motion-reduce:transition-none",
          scrolled
            ? "w-[min(72rem,calc(100%-1.5rem))] translate-y-3 rounded-xl border-border py-2 shadow-brutal-lg sm:w-[min(72rem,calc(100%-3rem))] sm:translate-y-4"
            : "w-full translate-y-0 rounded-none border-x-transparent border-t-transparent border-b-border py-4 shadow-[0_0_0_0_var(--border)]",
        )}
      >
        <ScrollProgress className="absolute inset-x-0 bottom-0" />
        <div
          className={cn(
            "mx-auto flex w-full max-w-6xl items-center justify-between gap-4",
            "transition-[padding] duration-[400ms] ease-(--ease-out-strong) motion-reduce:transition-none",
            scrolled ? "px-3 sm:px-4" : "px-4 sm:px-6",
          )}
        >
          <a href="#top" className="rounded-base" aria-label="CramRumble home">
            <Logo
              priority
              sizes="(min-width: 640px) 196px, 168px"
              alt=""
              className={cn(
                "h-6 origin-left transition-transform sm:h-7 duration-[400ms] ease-(--ease-out-strong) motion-reduce:transition-none",
                scrolled ? "scale-100" : "scale-110",
              )}
            />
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
                <Button
                  className="hidden font-bold sm:inline-flex"
                  render={<Link to="/dashboard" />}
                  nativeButton={false}
                  title={`Signed in as @${user.username}`}
                >
                  <LayoutDashboardIcon /> Dashboard
                </Button>
                <Button
                  variant="neutral"
                  size="icon"
                  className="hidden sm:inline-flex"
                  aria-label="Log out"
                  title="Log out"
                  onClick={logout}
                >
                  <LogOutIcon />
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
                <Button
                  className="hidden sm:inline-flex"
                  render={<Link to="/register" />}
                  nativeButton={false}
                >
                  Start cramming
                </Button>
              </>
            )}

            <Sheet>
              <SheetTrigger
                render={
                  <Button
                    variant="neutral"
                    size="icon"
                    className="xl:hidden"
                    aria-label="Open menu"
                  />
                }
              >
                <MenuIcon />
              </SheetTrigger>
              <SheetContent
                side="right"
                className="overflow-y-auto overscroll-contain bg-surface"
              >
                <SheetHeader>
                  <SheetTitle>
                    <Logo className="h-7" sizes="196px" />
                  </SheetTitle>
                  <SheetDescription>
                    Turn notes into a live quiz battle.
                  </SheetDescription>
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
                        Signed in as{" "}
                        <span className="font-semibold">@{user.username}</span>
                      </p>
                      <SheetClose
                        nativeButton={false}
                        render={
                          <Button
                            size="lg"
                            render={<Link to="/dashboard" />}
                            nativeButton={false}
                          />
                        }
                      >
                        <LayoutDashboardIcon /> Go to dashboard
                      </SheetClose>
                      <SheetClose
                        render={
                          <Button
                            variant="neutral"
                            size="lg"
                            onClick={logout}
                          />
                        }
                      >
                        <LogOutIcon /> Log out
                      </SheetClose>
                    </>
                  ) : (
                    <>
                      <SheetClose
                        render={
                          <Button
                            size="lg"
                            onClick={() => navigate("/register")}
                          />
                        }
                      >
                        Start cramming
                      </SheetClose>
                      <SheetClose
                        render={
                          <Button
                            variant="neutral"
                            size="lg"
                            onClick={() => navigate("/login")}
                          />
                        }
                      >
                        Log in
                      </SheetClose>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </nav>
    </motion.header>
  );
}
