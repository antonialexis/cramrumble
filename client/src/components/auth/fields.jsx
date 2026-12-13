import { useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { AlertTriangleIcon, ArrowRightIcon, EyeIcon, EyeOffIcon, LockIcon } from "@/components/icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { EASE_OUT } from "@/components/landing/motion-tokens"
import { cn } from "@/lib/utils"

const reveal = {
  initial: { opacity: 0, height: 0, y: -4 },
  animate: { opacity: 1, height: "auto", y: 0 },
  exit: { opacity: 0, height: 0, y: -4 },
  transition: { duration: 0.22, ease: EASE_OUT },
}

/**
 * Labelled input with a leading icon. On focus the field lifts off the page
 * and drops a hard shadow, like the brutal buttons when they're not pressed.
 */
export function AuthField({ id, label, icon: Icon, error, hint, note, trailing, className, ...input }) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`, note && `${id}-note`].filter(Boolean).join(" ")
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id} className="text-sm font-bold">
          {label}
        </Label>
        {hint && (
          <span id={`${id}-hint`} className="text-xs font-semibold text-foreground/60 tabular">
            {hint}
          </span>
        )}
      </div>
      <div className="group relative rounded-base transition-transform duration-200 ease-(--ease-out-strong) focus-within:-translate-x-[3px] focus-within:-translate-y-[3px]">
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-foreground/45 transition-colors group-focus-within:text-foreground"
        />
        <Input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            "h-12 bg-secondary-background pl-10.5 text-base font-medium transition-[box-shadow,background-color] duration-200 ease-(--ease-out-strong) placeholder:font-normal focus-visible:bg-background focus-visible:shadow-shadow focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none aria-invalid:bg-danger-soft",
            trailing && "pr-12",
          )}
          {...input}
        />
        {trailing && <div className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p key="error" id={`${id}-error`} {...reveal} className="text-sm font-semibold text-danger">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {note && (
          <motion.div key="note" id={`${id}-note`} {...reveal}>
            {note}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Password field with show/hide and a Caps Lock warning. */
export function PasswordField({ id, error, label = "Password", hint, children, ...input }) {
  const [visible, setVisible] = useState(false)
  const [caps, setCaps] = useState(false)
  const onKey = (e) => setCaps(e.getModifierState?.("CapsLock") ?? false)

  return (
    <AuthField
      id={id}
      label={label}
      icon={LockIcon}
      error={error}
      hint={hint}
      type={visible ? "text" : "password"}
      onKeyDown={onKey}
      onKeyUp={onKey}
      spellCheck={false}
      autoCapitalize="none"
      note={
        caps || children ? (
          <div className="flex flex-col gap-2">
            {caps && (
              <p className="inline-flex items-center gap-1.5 text-xs font-bold">
                <span className="rounded-[4px] border-2 border-border bg-main px-1 text-[10px]">⇪</span>
                Caps Lock is on
              </p>
            )}
            {children}
          </div>
        ) : null
      }
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="grid size-9 place-items-center rounded-base text-foreground/70 transition-colors duration-150 hover:bg-main hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-0"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={visible ? "off" : "on"}
              initial={{ opacity: 0, rotate: -30, scale: 0.6 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 30, scale: 0.6 }}
              transition={{ duration: 0.15 }}
            >
              {visible ? <EyeOffIcon className="size-[18px]" /> : <EyeIcon className="size-[18px]" />}
            </motion.span>
          </AnimatePresence>
        </button>
      }
      {...input}
    />
  )
}

const LEVELS = [
  null,
  { label: "Too short", color: "bg-tomato" },
  { label: "Okay", color: "bg-saffron" },
  { label: "Strong", color: "bg-lime" },
  { label: "Great", color: "bg-grass" },
]

function passwordLevel(pw) {
  if (!pw) return 0
  if (pw.length < 8) return 1
  const extras = [pw.length >= 12, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^A-Za-z0-9]/.test(pw)].filter(
    Boolean,
  ).length
  return extras >= 4 ? 4 : extras >= 2 ? 3 : 2
}

/** Four bars that fill as the password gets longer and more varied. */
export function PasswordMeter({ value }) {
  const level = passwordLevel(value)
  const info = LEVELS[level]
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-2 overflow-hidden rounded-full border-2 border-border bg-secondary-background">
            <motion.div
              className={cn("h-full origin-left", info?.color ?? "bg-transparent")}
              initial={false}
              animate={{ scaleX: i <= level ? 1 : 0 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: i <= level ? (i - 1) * 0.04 : 0 }}
            />
          </div>
        ))}
      </div>
      <span className="w-16 text-right text-xs font-bold">{info ? info.label : "8+ chars"}</span>
    </div>
  )
}

/** Form-level error (wrong password, server unreachable…). */
export function FormAlert({ message }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key={message}
          role="alert"
          initial={{ opacity: 0, height: 0, scale: 0.96 }}
          animate={{ opacity: 1, height: "auto", scale: 1 }}
          exit={{ opacity: 0, height: 0, scale: 0.96 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          <div className="flex items-start gap-2.5 rounded-base border-2 border-border bg-tomato px-3 py-2.5 text-sm font-semibold text-ink shadow-shadow">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <span>{message}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function SubmitButton({ busy, children, busyLabel }) {
  return (
    <Button
      type="submit"
      size="lg"
      disabled={busy}
      className="group/submit h-13 w-full text-base font-extrabold [&_svg]:size-5"
    >
      {busy ? (
        <>
          <Spinner className="size-5" aria-hidden="true" />
          {busyLabel}
        </>
      ) : (
        <>
          {children}
          <ArrowRightIcon className="transition-transform duration-200 ease-(--ease-out-strong) group-hover/submit:translate-x-1" />
        </>
      )}
    </Button>
  )
}
