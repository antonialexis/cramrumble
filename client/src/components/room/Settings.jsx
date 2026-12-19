import { motion, useReducedMotion } from "motion/react"

import { Segmented } from "@/components/account/Segmented"
import { MODES } from "@/components/dashboard/format"
import { CheckIcon, PlusIcon } from "@/components/icons"
import { SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { MODE_TONE, RULES } from "./constants"


const TIMES = [10, 20, 30, 45, 60]

function Stepper({ value, min, max, onChange, disabled, label }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <Button variant="neutral" size="icon" className="size-9 text-lg font-bold" aria-label="One fewer" disabled={disabled || value <= min} onClick={() => onChange(value - 1)} data-vfx="mini">
        −
      </Button>
      <output aria-live="polite" className="w-10 text-center text-xl font-semibold tabular">
        {value}
      </output>
      <Button variant="neutral" size="icon" className="size-9" aria-label="One more" disabled={disabled || value >= max} onClick={() => onChange(value + 1)} data-vfx="mini">
        <PlusIcon className="size-4" />
      </Button>
    </div>
  )
}

/** Host-only lobby settings → `update-room-settings` (SPEC §5.2). Changes apply as you make them. */
export function HostSettings({ settings, playerCount, busy, onChange }) {
  const reduce = useReducedMotion()
  const { mode, timeLimitSec, maxPlayers } = settings
  const minPlayers = Math.max(mode === "team_battle" ? 2 : 1, playerCount)

  return (
    <section aria-labelledby="settings-title" className="flex flex-col rounded-2xl border-2 border-border bg-surface shadow-shadow">
      <header className="flex items-center justify-between gap-2 border-b-2 border-border px-4 py-3">
        <h2 id="settings-title" className="font-semibold">
          Room settings
        </h2>
        <span className={cn("text-xs font-bold text-foreground/55 transition-opacity", busy ? "opacity-100" : "opacity-0")} aria-live="polite">
          {busy ? "Updating…" : ""}
        </span>
      </header>
      <div className="flex flex-col gap-5 p-4">
        <div role="radiogroup" aria-label="Mode" className="grid gap-2">
          {Object.entries(MODES).map(([value, m]) => {
            const on = mode === value
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={busy}
                data-no-vfx
                onClick={() => !on && onChange({ mode: value })}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl border-2 border-border p-2.5 text-left transition-[translate,box-shadow,background-color] duration-200 ease-(--ease-out-strong) disabled:cursor-wait",
                  on ? cn(MODE_TONE[value], "text-ink shadow-brutal-sm") : "bg-secondary-background hover:-translate-y-0.5",
                )}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-border bg-surface text-foreground">
                  <m.icon className="size-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.label}</span>
                  <span className={cn("block text-xs leading-snug font-semibold", on ? "text-ink/75" : "text-foreground/65")}>{m.blurb}</span>
                </span>
                {on && (
                  <motion.span
                    initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING}
                    className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-border bg-ink text-main"
                  >
                    <CheckIcon className="size-3.5" strokeWidth={3} />
                  </motion.span>
                )}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-bold" id="time-label">
              Time per question
            </span>
            {mode === "cram" && <span className="text-xs font-bold text-foreground/55">Cram has no timer</span>}
          </div>
          {mode === "cram" ? (
            <div className="grid h-10 place-items-center rounded-xl border-2 border-dashed border-border/50 text-sm font-bold text-foreground/55">Untimed</div>
          ) : (
            <Segmented
              size="sm"
              label="Time per question"
              value={timeLimitSec ?? 20}
              onChange={(t) => !busy && onChange({ timeLimitSec: t })}
              options={TIMES.map((t) => ({ value: t, label: `${t}s` }))}
            />
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-bold">Player limit</span>
            <span className="block text-xs font-semibold text-foreground/60">
              {mode === "team_battle" ? "At least 2 for teams" : "Up to 20"}
              {playerCount > 1 ? ` · ${playerCount} here now` : ""}
            </span>
          </span>
          <Stepper label="Player limit" value={maxPlayers} min={minPlayers} max={20} disabled={busy} onChange={(n) => onChange({ maxPlayers: n })} />
        </div>
      </div>
    </section>
  )
}

/** What a player sees instead of the controls: the mode and how it plays. */
export function ModeCard({ settings, quizTitle, totalQuestions }) {
  const m = MODES[settings.mode]
  return (
    <section aria-labelledby="mode-title" className="flex flex-col rounded-2xl border-2 border-border bg-surface shadow-shadow">
      <header className={cn("flex items-center gap-3 rounded-t-[14px] border-b-2 border-border px-4 py-3 text-ink", MODE_TONE[settings.mode])}>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-border bg-surface text-foreground">
          <m.icon className="size-[18px]" />
        </span>
        <span className="min-w-0">
          <h2 id="mode-title" className="font-semibold">
            {m.label}
          </h2>
          <p className="text-xs font-bold text-ink/70">
            {settings.timeLimitSec ? `${settings.timeLimitSec}s per question` : "Untimed"} · {totalQuestions} questions
          </p>
        </span>
      </header>
      <div className="flex flex-col gap-3 p-4">
        <p className="line-clamp-2 font-semibold" title={quizTitle}>
          {quizTitle}
        </p>
        <ul className="flex flex-col gap-2">
          {RULES[settings.mode].map((r) => (
            <li key={r} className="flex gap-2.5 text-sm font-medium">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 border-border bg-main text-ink">
                <CheckIcon className="size-3" strokeWidth={3} />
              </span>
              {r}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
