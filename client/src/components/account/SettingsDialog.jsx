import { motion } from "motion/react"

import CheckIcon from "@/components/icons/check-icon"
import PaletteIcon from "@/components/icons/palette-icon"
import RotateCcwIcon from "@/components/icons/rotate-ccw-icon"
import SlidersHorizontalIcon from "@/components/icons/sliders-horizontal-icon"
import { Snap } from "@/components/icons/Snap"
import SparklesIcon from "@/components/icons/sparkles-icon"
import UserIcon from "@/components/icons/user-icon"
import ZapIcon from "@/components/icons/zap-icon"
import { SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import { DEFAULT_PREFS, resetPreferences, usePreferences } from "@/lib/preferences"
import { cn } from "@/lib/utils"

import { MOD, THEME_OPTIONS } from "./options"
import { Segmented } from "./Segmented"
import { UserAvatar } from "./UserAvatar"

const MOTION_OPTIONS = [
  { value: "system", label: "System" },
  { value: "reduce", label: "Reduced" },
  { value: "full", label: "Full" },
]

function Section({ icon, title, children }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <span className="grid size-7 place-items-center rounded-md border-2 border-border bg-main text-ink">{icon}</span>
        {title}
      </h3>
      <div className="flex min-w-0 flex-col rounded-xl border-2 border-border bg-secondary-background">{children}</div>
    </section>
  )
}

function Row({ title, hint, control, htmlFor, stack }) {
  return (
    <div
      className={cn(
        "flex min-w-0 gap-3 px-4 py-3.5 not-first:border-t-2 not-first:border-border/15",
        stack ? "flex-col" : "flex-col min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between",
      )}
    >
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-sm font-semibold">
            {title}
          </label>
        ) : (
          <p className="text-sm font-semibold">{title}</p>
        )}
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  )
}

/** Miniature of the dashboard in a theme, so the choice is visible before it's made. */
function ThemePreview({ theme }) {
  const swatch = (dark) => (
    <div className={cn("flex h-full flex-col gap-1 p-1.5", dark ? "bg-[#1d1d21]" : "bg-[#f3eee4]")}>
      <div className={cn("h-2 w-full rounded-[3px] border border-black", dark ? "bg-[#2b2b30]" : "bg-[#fffdf8]")} />
      <div className="flex flex-1 gap-1">
        <div className={cn("w-1/3 rounded-[3px] border border-black", dark ? "bg-[#2b2b30]" : "bg-[#fffdf8]")} />
        <div className="flex flex-1 flex-col gap-1">
          <div className="h-2.5 rounded-[3px] border border-black bg-[#ffd21a]" />
          <div className={cn("flex-1 rounded-[3px] border border-black", dark ? "bg-[#2b2b30]" : "bg-[#fffdf8]")} />
        </div>
      </div>
    </div>
  )
  if (theme === "system")
    return (
      <div className="relative h-full">
        {swatch(false)}
        <div className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">{swatch(true)}</div>
      </div>
    )
  return swatch(theme === "dark")
}

function ThemePicker({ value, resolved, onChange }) {
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2.5 p-3 sm:gap-3 sm:p-4">
      {THEME_OPTIONS.map((t) => {
        const on = value === t.value
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-no-vfx
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => {
              const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
              if (!dir) return
              e.preventDefault()
              const i = THEME_OPTIONS.findIndex((o) => o.value === value)
              const next = THEME_OPTIONS[(i + dir + THEME_OPTIONS.length) % THEME_OPTIONS.length]
              onChange(next.value)
              e.currentTarget.parentElement.querySelectorAll("[role=radio]")[THEME_OPTIONS.indexOf(next)]?.focus()
            }}
            tabIndex={on ? 0 : -1}
            className={cn(
              "group/theme relative flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-border text-left outline-none",
              "transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              on ? "-translate-x-0.5 -translate-y-0.5 shadow-shadow" : "hover:-translate-y-0.5 hover:shadow-brutal-sm",
            )}
          >
            <div className="relative aspect-[4/3] w-full border-b-2 border-border">
              <ThemePreview theme={t.value} />
              {on && (
                <motion.span
                  layoutId="theme-check"
                  transition={SPRING}
                  className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full border-2 border-black bg-main text-ink"
                >
                  <CheckIcon size={11} strokeWidth={3} trigger="manual" />
                </motion.span>
              )}
            </div>
            <div className={cn("relative flex items-center gap-1.5 px-2.5 py-2 text-sm font-semibold", on ? "bg-main text-ink" : "bg-background")}>
              <Snap icon={t.icon} size={15} className="hidden min-[420px]:inline-flex" />
              <span className="truncate">{t.label}</span>
            </div>
            {t.value === "system" && (
              <span className="sr-only">, currently {resolved}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export function SettingsDialog({ open, onOpenChange, user, onAvatar }) {
  const [prefs, setPrefs] = usePreferences()
  const isDefault =
    prefs.theme === DEFAULT_PREFS.theme && prefs.motion === DEFAULT_PREFS.motion && prefs.effects === DEFAULT_PREFS.effects

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-background p-5 sm:max-w-xl sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-2xl">Settings</DialogTitle>
          <DialogDescription className="text-muted">Saved on this device and applied right away.</DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-6">
          <Section icon={<Snap icon={UserIcon} size={15} />} title="Profile">
            <div className="flex min-w-0 flex-wrap items-center gap-3 px-4 py-3.5">
              <UserAvatar user={user} className="size-14 rounded-xl shadow-shadow" />
              <div className="min-w-[10rem] flex-1">
                <p className="truncate font-bold">@{user.username}</p>
                <p className="truncate text-sm text-muted">{user.email}</p>
              </div>
              <Button variant="neutral" className="w-full gap-1.5 min-[480px]:w-auto" onClick={onAvatar}>
                <Snap icon={PaletteIcon} /> Change avatar
              </Button>
            </div>
            <p className="border-t-2 border-border/15 px-4 py-2.5 text-xs text-muted">
              Your username and email are set when you sign up.
            </p>
          </Section>

          <Section icon={<Snap icon={SparklesIcon} size={15} />} title="Appearance">
            <ThemePicker value={prefs.theme} resolved={prefs.resolvedTheme} onChange={(theme) => setPrefs({ theme })} />
            <p className="border-t-2 border-border/15 px-4 py-2.5 text-xs text-muted">
              System follows your device{prefs.theme === "system" ? `, which is ${prefs.resolvedTheme} right now` : ""}.
            </p>
          </Section>

          <Section icon={<Snap icon={SlidersHorizontalIcon} size={15} />} title="Motion and effects">
            <Row
              title="Animations"
              hint={
                prefs.reducedMotion
                  ? "Reduced: no parallax, drift or slide-ins. Things still fade so you can follow changes."
                  : "Full: slide-ins, parallax and the 3D background are on."
              }
              control={
                <Segmented
                  size="sm"
                  label="Animations"
                  value={prefs.motion}
                  onChange={(motion) => setPrefs({ motion })}
                  options={MOTION_OPTIONS}
                  className="w-full min-[480px]:w-60"
                />
              }
            />
            <Row
              title="Button effects"
              htmlFor="pref-effects"
              hint={
                prefs.reducedMotion
                  ? "Off while animations are reduced."
                  : "Small ink marks when you press buttons and toggles."
              }
              control={
                <Switch
                  id="pref-effects"
                  checked={prefs.effects && !prefs.reducedMotion}
                  disabled={prefs.reducedMotion}
                  onCheckedChange={(effects) => setPrefs({ effects })}
                />
              }
            />
          </Section>

          <Section icon={<Snap icon={ZapIcon} size={15} />} title="Keyboard shortcuts">
            {[
              ["Open settings", [MOD, ","]],
              ["Collapse or expand the sidebar", [MOD, "B"]],
              ["Search your quizzes", ["/"]],
            ].map(([label, keys]) => (
              <div key={label} className="flex items-center justify-between gap-3 px-4 py-3 not-first:border-t-2 not-first:border-border/15">
                <span className="text-sm">{label}</span>
                <span className="flex shrink-0 gap-1">
                  {keys.map((k) => (
                    <Kbd key={k} className="min-w-6 justify-center bg-background">
                      {k}
                    </Kbd>
                  ))}
                </span>
              </div>
            ))}
          </Section>
        </div>

        <DialogFooter className="mt-2 flex-row flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-4 sm:justify-between">
          <Button
            variant="neutral"
            className="gap-1.5"
            disabled={isDefault}
            onClick={() => {
              resetPreferences()
              toast.add({ title: "Settings reset", description: "Theme, animations and effects are back to their defaults.", type: "success" })
            }}
          >
            <Snap icon={RotateCcwIcon} /> Reset to defaults
          </Button>
          <Button className="font-bold" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
