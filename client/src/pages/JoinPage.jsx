import { useEffect, useId, useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { UserAvatar } from "@/components/account/UserAvatar"
import { AlertCircleIcon, ArrowLeftIcon, ArrowRightIcon, RefreshCwIcon } from "@/components/icons"
import { Logo } from "@/components/landing/Logo"
import { EASE_OUT, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { avatarSrc } from "@/lib/avatar"
import { useAuth } from "@/lib/auth"
import { joinRoom, roomError } from "@/lib/room"
import { Link, navigate } from "@/lib/router"
import { isValidRoomCode } from "@/lib/scoring"
import { cn } from "@/lib/utils"

const NAME_MAX = 24

/** Your face in the lobby, redrawn as you type your name (same Inkfolk seed the lobby uses). */
function NamePortrait({ name, user, useAccount }) {
  const reduce = useReducedMotion()
  const seed = name.trim() || "guest"
  const src = useMemo(() => avatarSrc({ seed, motion: false }), [seed])
  return (
    <div className="relative mx-auto size-24">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={useAccount ? "me" : seed}
          initial={reduce ? { opacity: 0 } : { scale: 0.7, rotate: -8, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { scale: 0.85, opacity: 0, transition: { duration: 0.12 } }}
          transition={SPRING_PLAYFUL}
          className="absolute inset-0"
        >
          {useAccount ? (
            <UserAvatar user={user} className="size-24 rounded-2xl shadow-shadow" />
          ) : (
            <span className="block size-24 overflow-hidden rounded-2xl border-2 border-border bg-periwinkle shadow-shadow">
              <img src={src} alt="" draggable={false} className="size-full object-cover" />
            </span>
          )}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

/** Room code + display name → `join-room` (SPEC §5.2). Guests welcome. */
export function JoinPanel({ code: initialCode = "", lockedCode = false, notice = null }) {
  const id = useId()
  const { user, token, status } = useAuth()
  const [code, setCode] = useState(initialCode.toUpperCase())
  // Signed-in players join under their username unless they type another name.
  const [typed, setTyped] = useState(null)
  const name = typed ?? user?.username.slice(0, NAME_MAX) ?? ""
  const [error, setError] = useState(notice)
  const [busy, setBusy] = useState(false)

  const nameOk = name.trim().length > 0 && name.trim().length <= NAME_MAX
  const codeOk = isValidRoomCode(code)
  const useAccount = !!user && name.trim() === user.username

  const submit = async (e) => {
    e.preventDefault()
    if (!codeOk) return setError("Room codes are 6 characters, like QZ7K4M.")
    if (!nameOk) return setError("Pick a name the others will see.")
    setBusy(true)
    setError(null)
    try {
      await joinRoom({ token, roomCode: code, displayName: name.trim() })
      navigate(`/room/${code}`)
    } catch (err) {
      setError(roomError(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-3 py-4">
        <Link to="/" aria-label="CramRumble home" className="rounded-base" data-no-vfx>
          <Logo alt="" className="h-6 sm:h-7" sizes="(min-width: 640px) 196px, 168px" />
        </Link>
        <Button variant="neutral" size="sm" className="font-bold" render={<Link to={user ? "/dashboard" : "/"} />} nativeButton={false}>
          <ArrowLeftIcon /> {user ? "Dashboard" : "Home"}
        </Button>
      </header>

      <main id="main" className="flex flex-1 items-start justify-center pt-[6vh] pb-10">
        <motion.section
          aria-labelledby={`${id}-title`}
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="w-full max-w-md rounded-2xl border-2 border-border bg-surface p-4 shadow-brutal-lg min-[380px]:p-5 sm:p-7"
        >
          <NamePortrait name={name} user={user} useAccount={useAccount} />
          <h1 id={`${id}-title`} className="mt-5 text-center text-3xl font-semibold">
            {lockedCode ? "Join this room" : "Join a game"}
          </h1>
          <p className="mt-1.5 text-center font-medium text-foreground/70">
            {lockedCode ? "Pick the name everyone will see." : "Type the code on the host's screen."}
          </p>

          <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-code`} className={cn("font-bold", lockedCode && "sr-only")}>
                Room code
              </label>
              <InputOTP
                id={`${id}-code`}
                maxLength={6}
                value={code}
                disabled={lockedCode || busy}
                onChange={(v) => {
                  setCode(v.toUpperCase())
                  setError(null)
                }}
                pattern="^[A-HJ-NP-Za-hj-np-z2-9]+$"
                inputMode="text"
                autoComplete="off"
                autoFocus={!lockedCode}
                aria-invalid={error && !codeOk ? true : undefined}
                containerClassName="justify-center"
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot
                      key={i}
                      index={i}
                      className={cn(
                        "size-9 text-base font-semibold min-[340px]:size-10 min-[380px]:size-11 min-[380px]:text-lg min-[420px]:size-12",
                        lockedCode ? "bg-main text-ink opacity-100" : "bg-secondary-background",
                      )}
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <label htmlFor={`${id}-name`} className="font-bold">
                  Your name
                </label>
                <span className={cn("text-xs font-bold tabular", name.trim().length > NAME_MAX ? "text-danger" : "text-foreground/50")}>
                  {name.trim().length} / {NAME_MAX}
                </span>
              </div>
              <input
                id={`${id}-name`}
                value={name}
                disabled={busy || status === "checking"}
                maxLength={NAME_MAX + 6}
                autoComplete="nickname"
                autoFocus={lockedCode}
                placeholder="What should we call you?"
                onChange={(e) => {
                  setTyped(e.target.value)
                  setError(null)
                }}
                className="h-12 w-full rounded-xl border-2 border-border bg-secondary-background px-3.5 text-lg font-semibold outline-none placeholder:text-base placeholder:font-medium placeholder:text-foreground/45 focus-visible:bg-surface focus-visible:shadow-brutal-sm focus-visible:outline-none"
              />
            </div>

            <AnimatePresence initial={false}>
              {error && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <span className="flex items-start gap-2 rounded-xl border-2 border-border bg-danger-soft p-3 text-sm font-semibold">
                    <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-danger" />
                    {error}
                  </span>
                </motion.p>
              )}
            </AnimatePresence>

            <Button type="submit" size="lg" className="h-12 text-base font-semibold" disabled={busy || !codeOk || !nameOk}>
              {busy ? <RefreshCwIcon className="size-5! animate-spin" /> : null}
              {busy ? "Joining…" : "Join room"}
              {!busy && <ArrowRightIcon className="size-5!" />}
            </Button>
          </form>

          {!user && status !== "checking" && (
            <p className="mt-5 border-t-2 border-border pt-4 text-center text-sm font-semibold text-foreground/70">
              Want to host your own?{" "}
              <Link to="/register" className="font-bold text-foreground underline decoration-2 underline-offset-4 hover:decoration-main">
                Make a free account
              </Link>
            </p>
          )}
        </motion.section>
      </main>
    </div>
  )
}

/** `/join` and `/join/:code`: a QR scan or a shared link lands here. */
export function JoinPage({ code = "" }) {
  useEffect(() => {
    document.title = "Join a game · CramRumble"
  }, [])
  return (
    <div className="mx-auto w-full max-w-[84rem] px-4 sm:px-6">
      <JoinPanel key={code} code={code} lockedCode={false} />
    </div>
  )
}
