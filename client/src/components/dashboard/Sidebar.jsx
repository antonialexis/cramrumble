import { LayoutGroup, motion, useReducedMotion } from "motion/react"
import {
  BarChartIcon,
  ChevronsLeftIcon,
  FileTextIcon,
  GaugeIcon,
  HeadphonesIcon,
  HistoryIcon,
  LayersIcon,
  LayoutDashboardIcon,
  RadioTowerIcon,
  TargetIcon,
  TrophyIcon,
} from "@/components/icons"

import { ProfileCard } from "@/components/account/ProfileMenu"
import { Logo, LogoMark } from "@/components/landing/Logo"
import { SPRING } from "@/components/landing/motion-tokens"
import { useCountUp } from "@/components/landing/useCountUp"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Link } from "@/lib/router"
import { cn } from "@/lib/utils"

/*
 * Collapse choreography: the rail's width animates (in DashboardPage) while
 * labels fade out fast and fade back in a beat late. Labels never wrap or
 * reflow; the panel's own edge clips them only once they're invisible.
 */
const fade =
  "whitespace-nowrap transition-[opacity,translate] duration-200 ease-(--ease-out-strong) delay-[180ms] group-data-collapsed/rail:pointer-events-none group-data-collapsed/rail:-translate-x-1.5 group-data-collapsed/rail:opacity-0 group-data-collapsed/rail:delay-0 motion-reduce:transition-none"
const showWhenShut =
  "opacity-0 transition-opacity duration-200 group-data-collapsed/rail:opacity-100 group-data-collapsed/rail:delay-150 motion-reduce:transition-none"

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { section: "Library" },
  { id: "quizzes", label: "My quizzes", icon: LayersIcon, count: "quizzes" },
  { id: "notes", label: "My notes", icon: FileTextIcon, count: "notes" },
  { section: "Progress" },
  { id: "weak-topics", label: "Weak topics", icon: TargetIcon, count: "weak", alert: true },
  { section: "Compete" },
  { id: "results", label: "Match history", icon: HistoryIcon, count: "played" },
  { id: "leaderboard", label: "Leaderboard", icon: BarChartIcon },
  { id: "badges", label: "Badges", icon: TrophyIcon, count: "badges" },
]

/** Icon-only rows get their label as a tooltip, so nothing is lost when shut. */
function Tip({ collapsed, label, children }) {
  return (
    <Tooltip disabled={!collapsed}>
      {children}
      <TooltipContent side="right" sideOffset={12} className="bg-ink font-bold text-cream">
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

function Row({ icon: Icon, label, active, count, alert, collapsed, onClick, href, reduce }) {
  const Tag = href ? "a" : "button"
  return (
    <Tip collapsed={collapsed} label={count ? `${label} · ${count}` : label}>
      <TooltipTrigger
        render={
          <Tag
            {...(href ? { href } : { type: "button" })}
            aria-current={active ? "location" : undefined}
            data-no-vfx
            onClick={(e) => {
              if (href) e.preventDefault()
              onClick()
            }}
          />
        }
        className={cn(
          "group/row relative flex h-10 w-full shrink-0 items-center rounded-lg text-left text-sm font-bold outline-none focus-visible:ring-2 focus-visible:ring-ring shorter:h-9",
          active && "text-main-foreground",
        )}
      >
        {active ? (
          <motion.span
            layoutId="rail-active"
            transition={reduce ? { duration: 0 } : SPRING}
            className="absolute inset-0 rounded-lg border-2 border-border bg-main shadow-shadow"
          />
        ) : (
          <span className="absolute inset-0 rounded-lg transition-colors duration-150 group-hover/row:bg-foreground/7" />
        )}
        <span className="relative grid w-12 shrink-0 place-items-center">
          <Icon
            className={cn(
              "size-[18px] transition-transform duration-200 ease-(--ease-out-strong)",
              !active && "group-hover/row:-rotate-8",
            )}
          />
          {count > 0 && alert && (
            <span
              className={cn("absolute -top-1 right-2.5 size-2.5 rounded-full border-2 border-border bg-tomato", showWhenShut)}
            />
          )}
        </span>
        <span className={cn("relative min-w-0 flex-1 truncate", fade)}>{label}</span>
        {count > 0 && (
          <span
            className={cn(
              "relative mr-2.5 rounded-full border-2 border-border px-1.5 text-[11px] leading-4 font-semibold tabular",
              alert ? "bg-tomato text-white" : "bg-secondary-background",
              fade,
            )}
          >
            {count}
          </span>
        )}
      </TooltipTrigger>
    </Tip>
  )
}

function SectionLabel({ children }) {
  return (
    <div className="relative flex h-6 shrink-0 items-end pb-1 shorter:h-2.5 shorter:pb-0">
      <span
        className={cn("pl-3 text-[11px] font-semibold tracking-[0.08em] text-foreground/55 uppercase shorter:hidden", fade)}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className={cn("absolute bottom-1.5 left-3.5 h-0.5 w-5 rounded-full bg-foreground/25 shorter:bottom-0.5", showWhenShut)}
      />
    </div>
  )
}

function Stats({ stats, collapsed, mode }) {
  const quizzes = useCountUp(stats.quizzes)
  const accuracy = useCountUp(stats.accuracy)
  return (
    <div className="relative h-[4.25rem] shrink-0 short:hidden">
      {/* The open layout keeps its full width, so tiles never squash while the rail narrows. */}
      <div className={cn("absolute inset-y-0 left-0 grid grid-cols-2 gap-2", mode === "rail" ? "w-[14.75rem]" : "w-full", fade)}>
        <div className="min-w-0 rounded-xl border-2 border-border bg-lime px-2.5 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase">
            <LayersIcon className="size-3.5 shrink-0" /> Quizzes
          </p>
          <p className="mt-1 text-2xl leading-none font-semibold tabular">{quizzes}</p>
        </div>
        <div className="min-w-0 rounded-xl border-2 border-border bg-sky px-2.5 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase">
            <GaugeIcon className="size-3.5 shrink-0" /> Accuracy
          </p>
          <p className="mt-1 text-2xl leading-none font-semibold tabular">{accuracy}%</p>
        </div>
      </div>
      {mode === "rail" && (
        <Tip collapsed={collapsed} label={`Accuracy ${stats.accuracy}% · ${stats.quizzes} quizzes`}>
          <TooltipTrigger
            render={<div aria-hidden={!collapsed || undefined} />}
            className={cn(
              "absolute inset-y-0 left-0 flex w-12 flex-col items-center justify-center gap-1 rounded-xl border-2 border-border bg-sky",
              showWhenShut,
              !collapsed && "pointer-events-none",
            )}
          >
            <GaugeIcon className="size-4" />
            <span className="text-[11px] leading-none font-semibold tabular">{accuracy}%</span>
          </TooltipTrigger>
        </Tip>
      )}
    </div>
  )
}

/**
 * Sidebar contents. `mode="rail"` is the docked sidebar that collapses to
 * icons; `mode="drawer"` is the same panel in the phone menu. Sized to the
 * viewport height (see the short/shorter variants) so it never scrolls.
 */
export function SidebarPanel({ mode, collapsed = false, user, stats, weakCount, badgeCount = 0, active, onSelect, onAction, onLogout, onAvatar, onSettings, onSupport }) {
  const reduce = useReducedMotion()
  const counts = { quizzes: stats.quizzes, notes: stats.notes, played: stats.played, weak: weakCount, badges: badgeCount }
  return (
    <LayoutGroup id={mode}>
      <div data-collapsed={collapsed || undefined} className="group/rail flex h-full min-h-0 flex-col gap-3 shorter:gap-2">
        <div className="flex h-12 shrink-0 items-center shorter:h-10">
          <Link to="/" aria-label="CramRumble home" className="flex h-full shrink-0 items-center rounded-lg" data-no-vfx>
            {/* Full wordmark when open; the bolt "u" alone fits the 48px collapsed rail. */}
            {collapsed ? (
              <LogoMark alt="" className="size-10 transition-transform duration-300 ease-(--ease-out-strong) hover:-rotate-6" />
            ) : (
              <Logo
                alt=""
                sizes="196px"
                className="h-7 origin-left transition-transform duration-300 ease-(--ease-out-strong) hover:-rotate-2 shorter:h-6"
              />
            )}
          </Link>
        </div>

        <ProfileCard
          user={user}
          collapsed={collapsed}
          mode={mode}
          onAvatar={onAvatar}
          onSettings={onSettings}
          onLogout={onLogout}
        />
        <Stats stats={stats} collapsed={collapsed} mode={mode} />

        <nav aria-label="Dashboard" className="flex min-h-0 flex-col gap-1 shorter:gap-0.5">
          {NAV.map((item) =>
            item.section ? (
              <SectionLabel key={item.section}>{item.section}</SectionLabel>
            ) : (
              <Row
                key={item.id ?? item.action}
                icon={item.icon}
                label={item.label}
                href={item.id ? `#${item.id}` : undefined}
                active={!!item.id && active === item.id}
                count={item.count ? counts[item.count] : 0}
                alert={item.alert}
                collapsed={collapsed}
                reduce={reduce}
                onClick={() => (item.id ? onSelect(item.id) : onAction(item.action))}
              />
            ),
          )}
        </nav>

        <div className="mt-auto flex shrink-0 flex-col gap-2 pt-1">
          <Tip collapsed={collapsed} label="Host a room">
            <TooltipTrigger
              render={<button type="button" onClick={() => onAction("host")} />}
              className="group/new flex h-10 w-full items-center rounded-lg border-2 border-border bg-main text-sm font-semibold shadow-shadow outline-none transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong) hover:translate-x-[3px] hover:translate-y-[3px] hover:shadow-none focus-visible:ring-2 focus-visible:ring-ring shorter:h-9"
            >
              <span className="grid w-11 shrink-0 place-items-center">
                <RadioTowerIcon className="size-[18px]" />
              </span>
              <span className={fade}>Host a room</span>
            </TooltipTrigger>
          </Tip>
          <Row icon={HeadphonesIcon} label="Contact support" collapsed={collapsed} reduce={reduce} onClick={onSupport} />
        </div>
      </div>
    </LayoutGroup>
  )
}

/** Round tab on the rail's edge that opens and shuts it. */
export function RailToggle({ collapsed, onToggle, controls }) {
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar"
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            aria-expanded={!collapsed}
            aria-controls={controls}
            data-vfx="mini"
            onClick={onToggle}
          />
        }
        className="absolute top-[1.15rem] -right-3.5 z-10 grid size-7 place-items-center rounded-full border-2 border-border bg-surface shadow-shadow outline-none transition-[translate,box-shadow,background-color] duration-150 ease-(--ease-out-strong) hover:bg-main focus-visible:ring-2 focus-visible:ring-ring active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
      >
        <ChevronsLeftIcon
          className={cn(
            "size-4 transition-transform duration-300 ease-(--ease-out-strong) motion-reduce:transition-none",
            collapsed && "rotate-180",
          )}
        />
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} className="bg-ink font-bold text-cream">
        {label} <span className="ml-1 text-cream/60">Ctrl B</span>
      </TooltipContent>
    </Tooltip>
  )
}
