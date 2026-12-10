import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react"
import { ArrowLeftIcon, LogOutIcon, TicketIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { Logo } from "@/components/landing/Logo"
import { EASE_OUT, SPRING, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { useAuth } from "@/lib/auth"
import { Link, navigate } from "@/lib/router"
import { cn } from "@/lib/utils"

import { LoginForm, RegisterForm } from "./AuthForms"
import { AuthShowcase } from "./AuthShowcase"

const HEAD = {
  login: { title: "Log in to CramRumble", sub: "Pick up where you left off." },
  register: { title: "Create your account", sub: "Free, and it takes about 20 seconds." },
}

/** Sliding pill that switches between the two pages (they're real URLs). */
function ModeSwitch({ mode }) {
  const items = [
    { to: "/login", key: "login", label: "Log in" },
    { to: "/register", key: "register", label: "Sign up" },
  ]
  return (
    <nav aria-label="Account" className="grid grid-cols-2 rounded-[12px] border-2 border-border bg-secondary-background p-1">
      {items.map((it) => {
        const active = it.key === mode
        return (
          <Link
            key={it.key}
            to={it.to}
            replace
            data-vfx
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-[8px] px-3 py-2 text-center text-sm font-extrabold transition-colors duration-200",
              active ? "text-ink" : "text-foreground/60 hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId="auth-mode-thumb"
                transition={SPRING_PLAYFUL}
                className="absolute inset-0 rounded-[8px] border-2 border-border bg-main shadow-[2px_2px_0_0_#111]"
              />
            )}
            <span className="relative">{it.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

/** Animates its height to fit the content as forms swap or errors appear. */
function AutoHeight({ children }) {
  const inner = useRef(null)
  const [height, setHeight] = useState("auto")
  const [animating, setAnimating] = useState(false)
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setHeight(entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    // Padding + negative margin leaves room for the focus lift and shadow inside the clip.
    <motion.div
      animate={{ height }}
      initial={false}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      onAnimationStart={() => setAnimating(true)}
      onAnimationComplete={() => setAnimating(false)}
      // Clip only while the height is moving, so nothing can stay cut off.
      className={cn("-mx-2", animating && "overflow-hidden")}
    >
      <div ref={inner} className="px-2 pt-1 pb-3">
        {children}
      </div>
    </motion.div>
  )
}

const CONFETTI = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.2
  const r = 120 + ((i * 37) % 90)
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r * 0.75 - 30,
    rotate: ((i * 71) % 360) - 180,
    color: ["#ffde21", "#f25454", "#7ccbe0", "#dcf55c", "#5fbf45", "#8b93ff"][i % 6],
    round: i % 4 === 0,
  }
})

/** Stamp + confetti that covers the card once the API accepts the details. */
function SuccessBurst({ user, mode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-20 grid place-items-center overflow-hidden rounded-[20px] bg-main"
      role="status"
    >
      {CONFETTI.map((c, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
          animate={{ x: c.x, y: [0, c.y, c.y + 140], scale: [0, 1, 1], rotate: c.rotate, opacity: [1, 1, 0] }}
          transition={{ duration: 1.4, ease: [0.2, 0.8, 0.3, 1], times: [0, 0.45, 1] }}
          style={{ backgroundColor: c.color }}
          className={cn("absolute top-1/2 left-1/2 size-3 border-2 border-border", c.round && "rounded-full")}
        />
      ))}
      <motion.div
        initial={{ scale: 2.4, rotate: -14, opacity: 0 }}
        animate={{ scale: 1, rotate: -4, opacity: 1 }}
        transition={{ type: "spring", duration: 0.55, bounce: 0.45, delay: 0.05 }}
        className="relative rounded-[14px] border-[3px] border-border bg-cream px-6 py-4 text-center shadow-brutal-lg"
      >
        <p className="text-3xl font-black tracking-tight sm:text-4xl">
          {mode === "register" ? "You're in!" : "Welcome back!"}
        </p>
        <p className="mt-1 text-sm font-bold">
          Hi, <span className="text-tomato">{user.username}</span>. Taking you in…
        </p>
      </motion.div>
    </motion.div>
  )
}

function SignedInCard({ user, onLogout }) {
  return (
    <div className="flex flex-col gap-5 py-2">
      <div className="rounded-[12px] border-2 border-border bg-lime px-4 py-3">
        <p className="text-sm font-semibold">You're signed in as</p>
        <p className="text-xl font-extrabold break-all">{user.username}</p>
        <p className="text-sm font-medium break-all text-foreground/70">{user.email}</p>
      </div>
      <Button size="lg" className="h-12 w-full text-base font-extrabold" render={<Link to="/" />} nativeButton={false}>
        Go to the home page
      </Button>
      <Button variant="neutral" size="lg" className="h-12 w-full text-base font-bold" onClick={onLogout}>
        <LogOutIcon /> Log out
      </Button>
    </div>
  )
}

export function AuthPage({ mode }) {
  const { user, status, logout } = useAuth()
  const reduce = useReducedMotion()
  const [draftEmail, setDraftEmail] = useState("")
  const [done, setDone] = useState(null)
  const [cardScope, animateCard] = useAnimate()
  const dir = mode === "register" ? 1 : -1

  useEffect(() => {
    document.title = mode === "login" ? "Log in · CramRumble" : "Sign up · CramRumble"
  }, [mode])

  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => {
      toast.add({
        title: done.mode === "register" ? "Account created" : "Signed in",
        description: `You're signed in as ${done.user.username}.`,
        type: "success",
      })
      navigate("/")
    }, 1500)
    return () => clearTimeout(t)
  }, [done])

  const onSuccess = (u) => setDone({ user: u, mode })
  const onError = () => {
    if (reduce || !cardScope.current) return
    animateCard(cardScope.current, { x: [0, -12, 10, -7, 5, -2, 0] }, { duration: 0.45, ease: "easeOut" })
  }

  const head = HEAD[mode]
  const showSignedIn = status === "authed" && user && !done
  const Form = mode === "login" ? LoginForm : RegisterForm

  return (
    <div className="relative min-h-dvh px-3 pt-3 pb-12 sm:px-6 sm:pt-4">
      <motion.header
        initial={reduce ? false : { y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: EASE_OUT }}
        className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-[14px] border-2 border-border bg-cream px-3 py-2 shadow-shadow sm:px-4"
      >
        <Link to="/" className="rounded-base" aria-label="CramRumble home">
          <Logo />
        </Link>
        <Button variant="neutral" size="sm" className="font-bold" render={<Link to="/" />} nativeButton={false}>
          <ArrowLeftIcon />
          <span>
            <span className="hidden min-[380px]:inline">Back to </span>home
          </span>
        </Button>
      </motion.header>

      <main className="mx-auto mt-5 grid max-w-6xl grid-cols-[minmax(0,1fr)] items-stretch gap-5 *:min-w-0 sm:mt-8 lg:grid-cols-[1.08fr_1fr] lg:gap-8">
        <motion.div
          initial={reduce ? false : { x: -48, rotate: -2, opacity: 0 }}
          animate={{ x: 0, rotate: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 0.1 }}
          className="flex"
        >
          <AuthShowcase mode={mode} />
        </motion.div>

        <motion.div
          initial={reduce ? false : { y: 48, rotate: 1.5, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          transition={{ ...SPRING, delay: 0.2 }}
          className="lg:self-center"
        >
          <section
            ref={cardScope}
            aria-labelledby="auth-title"
            className="relative rounded-[22px] border-2 border-border bg-cream p-5 shadow-brutal-lg sm:p-8 lg:shadow-brutal-xl"
          >
            <ModeSwitch mode={mode} />

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="mt-6"
              >
                <h1 id="auth-title" className="text-2xl font-extrabold sm:text-3xl">
                  {head.title}
                </h1>
                <p className="mt-1 text-sm font-medium text-foreground/70 sm:text-base">{head.sub}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-5">
              <AutoHeight>
                {showSignedIn ? (
                  <SignedInCard user={user} onLogout={logout} />
                ) : (
                  <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                    <motion.div
                      key={mode}
                      custom={dir}
                      variants={{
                        enter: (d) => ({ opacity: 0, x: 40 * d, filter: "blur(4px)" }),
                        center: { opacity: 1, x: 0, filter: "blur(0px)" },
                        exit: (d) => ({ opacity: 0, x: -40 * d, filter: "blur(4px)" }),
                      }}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.32, ease: EASE_OUT }}
                    >
                      <Form
                        initialEmail={draftEmail}
                        onEmailChange={setDraftEmail}
                        onSuccess={onSuccess}
                        onError={onError}
                      />
                    </motion.div>
                  </AnimatePresence>
                )}
              </AutoHeight>
            </div>

            <div className="mt-3 flex flex-col gap-3 border-t-2 border-dashed border-border/25 pt-5 text-sm font-semibold">
              <p>
                {mode === "login" ? "New to CramRumble? " : "Already have an account? "}
                <Link
                  to={mode === "login" ? "/register" : "/login"}
                  replace
                  className="font-extrabold underline decoration-2 underline-offset-4 transition-colors hover:decoration-tomato"
                >
                  {mode === "login" ? "Create an account" : "Log in"}
                </Link>
              </p>
              <Link
                to="/#top"
                className="group inline-flex w-fit items-center gap-2 rounded-base text-foreground/75 transition-colors hover:text-ink"
              >
                <TicketIcon className="size-4 transition-transform duration-200 group-hover:-rotate-12" />
                Got a room code? Join as a guest, no account needed.
              </Link>
            </div>

            <AnimatePresence>{done && <SuccessBurst user={done.user} mode={done.mode} />}</AnimatePresence>
          </section>
        </motion.div>
      </main>
    </div>
  )
}
