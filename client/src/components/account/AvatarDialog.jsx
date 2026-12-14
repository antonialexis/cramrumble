import { useMemo, useState } from "react"
import { AnimatePresence, motion } from "motion/react"

import CheckIcon from "@/components/icons/check-icon"
import RotateCcwIcon from "@/components/icons/rotate-ccw-icon"
import ShuffleIcon from "@/components/icons/shuffle-icon"
import SmileIcon from "@/components/icons/smile-icon"
import { Snap } from "@/components/icons/Snap"
import UserCheckIcon from "@/components/icons/user-check-icon"
import WandIcon from "@/components/icons/wand-icon"
import { EASE_OUT } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { AVATAR_STYLES, avatarSrc, effectiveGender, useAvatar } from "@/lib/avatar"
import { usePreferences } from "@/lib/preferences"
import { cn } from "@/lib/utils"

import { Segmented } from "./Segmented"

const FACES = 8
const GENDER_OPTIONS = [
  { value: "auto", label: "Auto", icon: <Snap icon={WandIcon} size={15} /> },
  { value: "masculine", label: "Male", icon: <Snap icon={UserCheckIcon} size={15} /> },
  { value: "feminine", label: "Female", icon: <Snap icon={SmileIcon} size={15} /> },
]
const STYLE_OPTIONS = AVATAR_STYLES.map((s) => ({ value: s.id, label: s.label }))

const randomSeeds = (username) =>
  Array.from({ length: FACES }, () => `${username}~${Math.random().toString(36).slice(2, 8)}`)

const genderWord = { masculine: "male", feminine: "female" }

function Field({ label, hint, children, action }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm font-bold">{label}</p>
        {action}
      </div>
      {children}
      {hint && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
    </div>
  )
}

function Editor({ user, onDone }) {
  const [{ reducedMotion }] = usePreferences()
  const { config, save } = useAvatar(user)
  const [draft, setDraft] = useState({ seed: config.seed, style: config.style, gender: config.gender })
  const [seeds, setSeeds] = useState(() => {
    const first = [...new Set([config.seed, user.username])]
    return [...first, ...randomSeeds(user.username)].slice(0, FACES)
  })
  const [round, setRound] = useState(0)

  const detected = config.detected
  const gender = effectiveGender({ ...draft, detected })
  const preview = useMemo(
    () => avatarSrc({ seed: draft.seed, style: draft.style, gender, motion: !reducedMotion }),
    [draft.seed, draft.style, gender, reducedMotion],
  )
  const thumbs = useMemo(
    () => seeds.map((seed) => ({ seed, src: avatarSrc({ seed, style: draft.style, gender, motion: false }) })),
    [seeds, draft.style, gender],
  )

  const autoHint = !detected
    ? "Reading your username…"
    : detected.gender
      ? `@${user.username} reads as a ${genderWord[detected.gender]} name, so you get ${genderWord[detected.gender]} faces.`
      : `We couldn't find a first name in @${user.username}, so any face can come up. Pick Male or Female to choose.`

  const changed = draft.seed !== config.seed || draft.style !== config.style || draft.gender !== config.gender

  const shuffle = () => {
    const next = randomSeeds(user.username)
    setSeeds(next)
    setRound((r) => r + 1)
    setDraft((d) => ({ ...d, seed: next[0] }))
  }

  const commit = () => {
    save({ ...draft, detected })
    toast.add({ title: "Avatar updated", description: "Your new face is on your profile.", type: "success" })
    onDone()
  }

  return (
    <>
      <div className="grid min-w-0 gap-6 sm:grid-cols-[11.5rem_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-secondary-background p-4 sm:self-start">
          <div className="relative size-36 sm:size-[9.5rem]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={preview}
                src={preview}
                alt={`Avatar preview for @${user.username}`}
                draggable={false}
                initial={reducedMotion ? false : { scale: 0.85, rotate: -4, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0, transition: { duration: 0.12 } }}
                transition={{ duration: 0.32, ease: EASE_OUT }}
                className="absolute inset-0 size-full rounded-2xl border-2 border-border bg-background object-cover shadow-brutal-lg"
              />
            </AnimatePresence>
          </div>
          <div className="min-w-0 text-center">
            <p className="truncate text-sm font-bold">@{user.username}</p>
            <p className="text-xs text-muted">
              {AVATAR_STYLES.find((s) => s.id === draft.style).label} · {gender ? genderWord[gender] : "any"} face
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Field label="Face type" hint={draft.gender === "auto" ? autoHint : `Only ${genderWord[draft.gender]} faces, whatever your username.`}>
            <Segmented
              label="Face type"
              value={draft.gender}
              onChange={(g) => setDraft((d) => ({ ...d, gender: g }))}
              options={GENDER_OPTIONS}
            />
          </Field>

          <Field label="Style">
            <Segmented
              label="Style"
              value={draft.style}
              onChange={(s) => setDraft((d) => ({ ...d, style: s }))}
              options={STYLE_OPTIONS}
            />
          </Field>

          <Field
            label="Pick a face"
            action={
              <Button variant="neutral" size="sm" className="h-8 gap-1.5 px-2.5 text-xs" onClick={shuffle}>
                <Snap icon={ShuffleIcon} size={14} /> More faces
              </Button>
            }
          >
            <div role="radiogroup" aria-label="Faces" className="grid grid-cols-4 gap-2">
              {thumbs.map((t, i) => {
                const on = t.seed === draft.seed
                return (
                  <motion.button
                    key={`${round}-${t.seed}`}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`Face ${i + 1}`}
                    data-no-vfx
                    initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT, delay: reducedMotion ? 0 : i * 0.03 }}
                    onClick={() => setDraft((d) => ({ ...d, seed: t.seed }))}
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-xl border-2 border-border outline-none",
                      "transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      on ? "-translate-x-0.5 -translate-y-0.5 shadow-shadow" : "hover:-translate-y-0.5 hover:shadow-brutal-sm",
                    )}
                  >
                    <img src={t.src} alt="" draggable={false} className="size-full object-cover" />
                    {on && (
                      <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full border-2 border-border bg-main text-ink">
                        <CheckIcon size={11} strokeWidth={3} trigger="manual" />
                      </span>
                    )}
                  </motion.button>
                )
              })}
            </div>
          </Field>
        </div>
      </div>

      <DialogFooter className="mt-2 flex-row flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-4 sm:justify-between">
        <Button
          variant="neutral"
          className="gap-1.5"
          onClick={() => setDraft({ seed: user.username, style: "folk", gender: "auto" })}
          disabled={draft.seed === user.username && draft.style === "folk" && draft.gender === "auto"}
        >
          <Snap icon={RotateCcwIcon} /> Reset
        </Button>
        <div className="flex gap-2">
          <Button variant="neutral" onClick={onDone}>
            Cancel
          </Button>
          <Button className="gap-1.5 font-bold" onClick={commit} disabled={!changed}>
            <Snap icon={CheckIcon} /> Save avatar
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}

export function AvatarDialog({ open, onOpenChange, user }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-background p-5 sm:max-w-2xl sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-2xl">Change avatar</DialogTitle>
          <DialogDescription className="text-muted">
            Hand-drawn faces by Inkfolk, made on your device. Pick one and save it.
          </DialogDescription>
        </DialogHeader>
        {open && <Editor user={user} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
