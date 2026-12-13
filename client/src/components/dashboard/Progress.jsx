import { useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { FileTextIcon, FileTypeIcon, HistoryIcon, SparklesIcon, TargetIcon, Trash2Icon, TrophyIcon, TypeIcon, UsersIcon } from "@/components/icons"

import { EASE_OUT, SPRING } from "@/components/landing/motion-tokens"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { toast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"

import { formatNumber, MODES, ordinal, shortDate, timeAgo } from "./format"
import { errorCopy } from "./useDashboardData"

export function Panel({ id, title, icon: Icon, tone, action, children, className }) {
  return (
    <Card
      id={id}
      role="region"
      aria-labelledby={`${id}-title`}
      className={cn("min-w-0 scroll-mt-28 gap-0 rounded-2xl bg-surface py-0", className)}
    >
      <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border px-4 py-3 sm:px-5">
        <CardTitle className="min-w-0">
          <h2 id={`${id}-title`} className="flex min-w-0 items-center gap-2.5 text-base sm:text-lg">
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border", tone)}>
              <Icon className="size-4" />
            </span>
            <span className="truncate">{title}</span>
          </h2>
        </CardTitle>
        {action}
      </CardHeader>
      {children}
    </Card>
  )
}

/** Neobrutalist empty state shared by the progress panels. */
export function PanelEmpty({ icon: Icon, title, children, action }) {
  return (
    <Empty className="m-4 w-auto gap-3 p-6 sm:m-5 md:p-8">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="bg-main">
          <Icon />
        </EmptyMedia>
        <EmptyTitle className="text-sm">{title}</EmptyTitle>
        <EmptyDescription className="text-xs text-muted">{children}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}

/** Accuracy across the newest matches, oldest first: one series, ink line over a volt wash. */
function AccuracyTrend({ recent }) {
  const data = [...recent]
    .slice(0, 10)
    .reverse()
    .map((r, i) => ({ n: i + 1, accuracy: r.mySummary.accuracy, title: r.quizTitle, when: shortDate(r.endedAt) }))
  if (data.length < 2) return null
  return (
    <figure className="border-b-2 border-border px-4 pt-3 pb-2 sm:px-5">
      <figcaption className="flex items-baseline justify-between gap-3 text-xs">
        <span>Accuracy, last {data.length} matches</span>
        <span className="text-muted tabular">{data.at(-1).accuracy}% latest</span>
      </figcaption>
      <ChartContainer config={{ accuracy: { label: "Accuracy", color: "var(--color-ink)" } }} className="mt-2 aspect-auto h-32 w-full">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke="var(--color-ink)" strokeOpacity={0.1} />
          <XAxis dataKey="n" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} tickMargin={6} />
          <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} unit="%" />
          <ChartTooltip
            cursor={{ stroke: "var(--color-ink)", strokeWidth: 2, strokeDasharray: "4 4" }}
            content={<ChartTooltipContent labelFormatter={(_, p) => p?.[0]?.payload?.title} formatter={(v) => `${v}% accuracy`} />}
          />
          <Area
            dataKey="accuracy"
            type="monotone"
            stroke="var(--color-ink)"
            strokeWidth={2}
            fill="var(--main)"
            fillOpacity={0.55}
            dot={{ r: 4, fill: "var(--main)", stroke: "var(--color-ink)", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "var(--main)", stroke: "var(--color-ink)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ChartContainer>
    </figure>
  )
}

/** Prev / numbered / next pager for the paged history (§4.5 page & limit). */
function HistoryPager({ page, pages, onPage }) {
  if (pages <= 1) return null
  const go = (n) => (e) => {
    e.preventDefault()
    if (n >= 1 && n <= pages && n !== page) onPage(n)
  }
  return (
    <Pagination className="border-t-2 border-border px-3 py-3">
      <PaginationContent className="flex-wrap justify-center">
        <PaginationItem>
          <PaginationPrevious href="#results" onClick={go(page - 1)} aria-disabled={page === 1} className={cn(page === 1 && "pointer-events-none opacity-50")} />
        </PaginationItem>
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <PaginationItem key={n}>
            <PaginationLink href="#results" isActive={n === page} onClick={go(n)} className="tabular">
              {n}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext href="#results" onClick={go(page + 1)} aria-disabled={page === pages} className={cn(page === pages && "pointer-events-none opacity-50")} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}

/* ---------- Results (§4.5 GET /api/results?mode=) ---------- */

const MODE_FILTERS = [
  ["", "All"],
  ["cram", "Cram"],
  ["party", "Party"],
  ["team_battle", "Team"],
]

export function ResultsPanel({ results, recent, mode, loading, onFilter, page, pages }) {
  const reduce = useReducedMotion()
  return (
    <Panel
      id="results"
      title="Match history"
      icon={HistoryIcon}
      tone="bg-main"
      action={
        <div role="radiogroup" aria-label="Filter by mode" className="flex rounded-lg border-2 border-border bg-secondary-background p-0.5">
          {MODE_FILTERS.map(([value, label]) => {
            const on = mode === value
            return (
              <button
                key={value || "all"}
                type="button"
                role="radio"
                aria-checked={on}
                data-no-vfx
                onClick={() => !on && onFilter(value)}
                className={cn(
                  "relative rounded-md px-2.5 py-1 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-sm",
                  on && "text-main-foreground",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="mode-filter"
                    transition={reduce ? { duration: 0 } : SPRING}
                    className="absolute inset-0 rounded-md border-2 border-border bg-main"
                  />
                )}
                <span className="relative">{label}</span>
              </button>
            )
          })}
        </div>
      }
    >
      {!mode && <AccuracyTrend recent={recent} />}
      <div className={cn("relative transition-opacity duration-200", loading && "opacity-50")} aria-busy={loading}>
        {results.length === 0 ? (
          <PanelEmpty icon={TrophyIcon} title={mode ? `No ${MODES[mode].label} matches` : "No matches yet"}>
            {mode ? "Matches you finish in this mode show up here." : "Host a room and every finished match lands in your history."}
          </PanelEmpty>
        ) : (
          <ul className="divide-y-2 divide-border/15">
            <AnimatePresence initial={false} mode="popLayout">
              {results.map((r, i) => {
                const m = MODES[r.mode]
                const rank = r.mySummary.rank
                return (
                  <motion.li
                    key={r._id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: EASE_OUT, delay: Math.min(i, 6) * 0.03 }}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-5"
                  >
                    <span
                      className={cn(
                        "grid size-11 place-items-center rounded-lg border-2 border-border text-sm font-semibold tabular",
                        rank === 1 ? "bg-main" : rank === 2 ? "bg-secondary-background" : "bg-surface",
                      )}
                      aria-label={`Placed ${ordinal(rank)}`}
                    >
                      {rank === 1 ? <TrophyIcon className="size-5" /> : ordinal(rank)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold" title={r.quizTitle}>
                        {r.quizTitle}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-foreground/65">
                        <span className={cn("inline-flex items-center gap-1 rounded-full border-2 border-border px-1.5 leading-4 font-semibold text-ink", m.tone)}>
                          <m.icon className="size-3" />
                          {m.label}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <UsersIcon className="size-3" />
                          {r.playerCount}
                        </span>
                        <span title={new Date(r.endedAt).toLocaleString()}>{timeAgo(r.endedAt)}</span>
                        <span className="font-mono tracking-wider">{r.roomCode}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular">{formatNumber(r.mySummary.score)}</p>
                      <p
                        className={cn(
                          "text-xs font-bold tabular",
                          r.mySummary.accuracy < 70 ? "text-tomato" : "text-foreground/65",
                        )}
                      >
                        {r.mySummary.accuracy}%
                      </p>
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
      <HistoryPager page={page} pages={pages} onPage={(n) => onFilter(mode, n)} />
    </Panel>
  )
}

/* ---------- Weak topics (§4.5 GET /api/results/weak-topics) ---------- */

export function WeakTopicsPanel({ topics }) {
  const reduce = useReducedMotion()
  const { threshold, allTopics, weakTopics } = topics
  return (
    <Panel
      id="weak-topics"
      title="Topic accuracy"
      icon={TargetIcon}
      tone="bg-tomato text-white"
      action={
        weakTopics.length > 0 && (
          <span className="rounded-full border-2 border-border bg-tomato px-2.5 text-xs leading-6 font-semibold text-white">
            {weakTopics.length} under {threshold}%
          </span>
        )
      }
    >
      {allTopics.length === 0 ? (
        <PanelEmpty icon={TargetIcon} title="No topics yet">
          Play a few matches and every topic you answer shows up here, weakest first.
        </PanelEmpty>
      ) : (
        <div className="px-4 pt-3 pb-4 sm:px-5">
          <p className="text-sm font-medium text-foreground/70">
            Topics under {threshold}% across all your matches get flagged. Rematch those quizzes first.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {allTopics.map((t, i) => {
              const weak = t.accuracy < threshold
              return (
                <li key={t.topic} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-semibold" title={t.topic}>
                      {t.topic}
                    </span>
                    <span className="shrink-0 font-bold tabular">
                      <span className={weak ? "text-tomato" : undefined}>{t.accuracy}%</span>
                      <span className="text-foreground/55">
                        {" "}
                        · {t.correct}/{t.total}
                      </span>
                    </span>
                  </div>
                  {/* The track watches the viewport: a scaleX(0) fill has no area to intersect. */}
                  <motion.div
                    initial={reduce ? false : "hidden"}
                    whileInView="show"
                    viewport={{ once: true, amount: 0.6 }}
                    className="relative mt-1.5 h-3.5 overflow-hidden rounded-full border-2 border-border bg-secondary-background"
                  >
                    <motion.div
                      className={cn("h-full origin-left rounded-r-full border-r-2 border-border", weak ? "bg-tomato" : "bg-grass")}
                      style={{ width: `${Math.max(t.accuracy, 2)}%` }}
                      variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1 } }}
                      transition={{ duration: 0.7, ease: EASE_OUT, delay: Math.min(i, 8) * 0.05 }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 w-0.5 bg-ink"
                      style={{ left: `${threshold}%` }}
                    />
                  </motion.div>
                </li>
              )
            })}
          </ul>
          <Marker variant="border" className="mt-4 text-xs text-muted">
            <MarkerIcon className="flex justify-center">
              <span className="h-3 w-0.5 bg-ink" />
            </MarkerIcon>
            <MarkerContent>{threshold}% line: topics left of it are flagged weak</MarkerContent>
          </Marker>
        </div>
      )}
    </Panel>
  )
}

/* ---------- Notes (§4.3 GET/DELETE /api/notes) ---------- */

const SOURCE_ICON = { pdf: FileTextIcon, docx: FileTypeIcon, txt: FileTextIcon, text: TypeIcon, image: FileTextIcon }
const SOURCE_LABEL = { pdf: "PDF", docx: "DOCX", txt: "TXT", text: "Pasted", image: "Image" }

export function NotesPanel({ notes, onGenerate, onUpload, onRemove }) {
  const reduce = useReducedMotion()
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await onRemove(target._id)
      toast.add({ title: "Note deleted", description: "Quizzes made from it stay in your library.", type: "success" })
      setTarget(null)
    } catch (err) {
      toast.add({ title: "Couldn't delete that note", description: errorCopy(err), type: "error" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel
      id="notes"
      title="Your notes"
      icon={FileTextIcon}
      tone="bg-sky"
      action={
        <Button variant="neutral" size="sm" className="font-bold" onClick={onUpload}>
          Add notes
        </Button>
      }
    >
      {notes.length === 0 ? (
        <PanelEmpty
          icon={FileTextIcon}
          title="No notes yet"
          action={
            <Button size="sm" onClick={onUpload}>
              Add notes
            </Button>
          }
        >
          Notes you upload or paste live here, ready to turn into more quizzes.
        </PanelEmpty>
      ) : (
        <ul className="grid gap-3 p-4 sm:p-5 @min-[40rem]/main:grid-cols-2">
          <AnimatePresence initial={false} mode="popLayout">
            {notes.map((n) => {
              const Icon = SOURCE_ICON[n.sourceType] ?? FileTextIcon
              return (
                <motion.li
                  key={n._id}
                  layout={!reduce}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  className="min-w-0"
                >
                  <Item size="sm" className="flex-nowrap bg-surface shadow-brutal-sm">
                  <ItemMedia className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-border bg-secondary-background">
                    <Icon className="size-[18px]" />
                  </ItemMedia>
                  <ItemContent className="min-w-0">
                    <ItemTitle className="block w-full truncate" title={n.title}>
                      {n.title}
                    </ItemTitle>
                    <ItemDescription className="truncate text-xs text-muted">
                      {SOURCE_LABEL[n.sourceType]} · {formatNumber(n.wordCount)} words · {shortDate(n.createdAt)}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="shrink-0 gap-2">
                  <Button
                    variant="neutral"
                    size="icon-sm"
                    aria-label={`Make a quiz from ${n.title}`}
                    title="Make a quiz"
                    data-vfx="mini"
                    onClick={() => onGenerate(n)}
                  >
                    <SparklesIcon />
                  </Button>
                  <Button
                    variant="neutral"
                    size="icon-sm"
                    aria-label={`Delete ${n.title}`}
                    title="Delete note"
                    data-vfx="mini"
                    onClick={() => setTarget(n)}
                  >
                    <Trash2Icon />
                  </Button>
                  </ItemActions>
                  </Item>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}

      <AlertDialog open={!!target} onOpenChange={(open) => !open && !busy && setTarget(null)}>
        <AlertDialogContent className="bg-surface">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold">Delete this note?</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              "{target?.title}" will be removed and can't be recovered. Quizzes you already made from it keep working.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep it</AlertDialogCancel>
            <Button className="bg-tomato font-semibold text-white" disabled={busy} onClick={confirm}>
              <Trash2Icon /> {busy ? "Deleting…" : "Delete note"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  )
}
