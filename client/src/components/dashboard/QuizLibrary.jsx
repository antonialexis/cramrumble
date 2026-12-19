import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  FileTextIcon,
  LayersIcon,
  MoreHorizontalIcon,
  PencilLineIcon,
  PlusIcon,
  RadioTowerIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "@/components/icons"

import { SPRING } from "@/components/landing/motion-tokens"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/components/ui/toast"
import { navigate } from "@/lib/router"
import { cn } from "@/lib/utils"

import { DIFFICULTY, shortDate, toneFor } from "./format"
import { errorCopy } from "./useDashboardData"

const DIFF_ITEMS = { all: "All levels", easy: "Easy", medium: "Medium", hard: "Hard", mixed: "Mixed" }
const SORT_ITEMS = { newest: "Newest", longest: "Longest", az: "A to Z" }
const SORTERS = {
  newest: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  longest: (a, b) => b.questionCount - a.questionCount,
  az: (a, b) => a.title.localeCompare(b.title),
}

function Pips({ level }) {
  const d = DIFFICULTY[level] ?? DIFFICULTY.mixed
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-border bg-surface py-0.5 pr-2 pl-1.5 text-[11px] leading-4 font-semibold">
      {d.pips ? (
        <span className="flex gap-0.5" aria-hidden="true">
          {[1, 2, 3].map((p) => (
            <span key={p} className={cn("size-1.5 rounded-full border-2 border-border", p <= d.pips ? "bg-ink" : "bg-transparent")} />
          ))}
        </span>
      ) : (
        <span aria-hidden="true" className="size-2.5 rounded-full border-2 border-border bg-main" />
      )}
      {d.label}
    </span>
  )
}

function QuizCard({ quiz, fresh, onHost, onDelete, notesById }) {
  const reduce = useReducedMotion()
  const ref = useRef(null)
  const tone = toneFor(quiz._id)
  const note = quiz.noteId ? notesById.get(quiz.noteId) : null
  const darkTone = tone === "bg-tomato"

  useEffect(() => {
    if (fresh) ref.current?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" })
  }, [fresh, reduce])

  return (
    <motion.li
      ref={ref}
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
      transition={SPRING}
      className="min-w-0"
    >
      <article
        className={cn(
          "group flex h-full flex-col overflow-hidden rounded-2xl border-2 border-border bg-surface shadow-shadow transition-[translate,box-shadow] duration-200 ease-(--ease-out-strong) hover:-translate-y-1 hover:shadow-shadow",
          fresh && "ring-[3px] ring-ring ring-offset-[3px] ring-offset-saffron",
        )}
      >
        <div className={cn("relative h-28 overflow-hidden border-b-2 border-border", tone, darkTone && "text-white")}>
          <span
            aria-hidden="true"
            className="absolute -right-6 -bottom-10 size-32 rounded-full border-2 border-border bg-cream/35 transition-transform duration-500 ease-(--ease-out-strong) group-hover:-translate-x-3 group-hover:-translate-y-2"
          />
          <span
            aria-hidden="true"
            className="absolute top-4 right-16 size-7 rotate-12 rounded-md border-2 border-border bg-main transition-transform duration-500 ease-(--ease-out-strong) group-hover:rotate-45"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 text-ink">
            <Pips level={quiz.difficulty} />
            {fresh && (
              <span className="rounded-full border-2 border-border bg-main px-2 text-[11px] leading-4 font-semibold">New</span>
            )}
          </div>
          <p className="absolute bottom-2 left-3 flex items-end gap-1.5 leading-none">
            <span className="text-5xl font-semibold tracking-[-0.04em] tabular">{quiz.questionCount}</span>
            <span className="pb-1 text-sm font-semibold">questions</span>
          </p>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 text-lg leading-snug font-semibold" title={quiz.title}>
            {quiz.title}
          </h3>
          {quiz.description && (
            <p className="mt-1 line-clamp-2 text-sm font-medium text-foreground/70">{quiz.description}</p>
          )}
          <p className="mt-3 flex min-w-0 items-center gap-1.5 text-xs font-bold text-foreground/65">
            {note ? <FileTextIcon className="size-3.5 shrink-0" /> : <PencilLineIcon className="size-3.5 shrink-0" />}
            <span className="truncate">{note ? note.title : "Written by hand"}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{shortDate(quiz.createdAt)}</span>
          </p>

          <div className="mt-auto flex items-center gap-2 pt-4">
            <Button className="min-w-0 flex-1 font-semibold" onClick={() => onHost(quiz)}>
              <RadioTowerIcon /> Host
            </Button>
            <Button variant="neutral" size="icon" aria-label={`Edit questions in ${quiz.title}`} data-vfx="mini" onClick={() => navigate(`/quizzes/${quiz._id}/edit`)}>
              <PencilLineIcon />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="neutral" size="icon" aria-label={`More for ${quiz.title}`} data-vfx="mini" />}
              >
                <MoreHorizontalIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                <DropdownMenuItem onClick={() => navigate(`/quizzes/${quiz._id}/edit`)}>
                  <PencilLineIcon /> Edit questions
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onDelete(quiz)} className="text-tomato">
                  <Trash2Icon /> Delete quiz
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </article>
    </motion.li>
  )
}

export function QuizLibrary({ quizzes, notes, freshId, onHost, onCreate, onRemove }) {
  const [query, setQuery] = useState("")
  const [difficulty, setDifficulty] = useState("all")
  const [sort, setSort] = useState("newest")
  const [target, setTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const search = useRef(null)
  const notesById = useMemo(() => new Map(notes.map((n) => [n._id, n])), [notes])

  // "/" jumps to search, like most app libraries.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      e.preventDefault()
      search.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return quizzes
      .filter((z) => difficulty === "all" || z.difficulty === difficulty)
      .filter((z) => !q || z.title.toLowerCase().includes(q) || z.description?.toLowerCase().includes(q))
      .sort(SORTERS[sort])
  }, [quizzes, query, difficulty, sort])

  const filtered = query.trim() || difficulty !== "all"
  const clear = () => {
    setQuery("")
    setDifficulty("all")
  }

  const confirmDelete = async () => {
    if (!target) return
    setDeleting(true)
    try {
      await onRemove(target._id)
      toast.add({ title: "Quiz deleted", description: `"${target.title}" is gone for good.`, type: "success" })
      setTarget(null)
    } catch (err) {
      toast.add({ title: "Couldn't delete that quiz", description: errorCopy(err), type: "error" })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section id="quizzes" aria-labelledby="quizzes-title" className="scroll-mt-28">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h2 id="quizzes-title" className="flex items-center gap-2.5 text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
          Your quizzes
          <span className="rounded-full border-2 border-border bg-surface px-2.5 text-base leading-7 font-semibold tabular">
            {quizzes.length}
          </span>
        </h2>
        <div className="flex gap-2">
          <Button variant="neutral" size="sm" className="font-bold" onClick={() => navigate("/quizzes/new")}>
            <PencilLineIcon /> Write one
          </Button>
          <Button variant="neutral" size="sm" className="font-bold" onClick={onCreate}>
            <PlusIcon /> From notes
          </Button>
        </div>
      </div>

      {quizzes.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-border bg-surface p-2 shadow-shadow @min-[40rem]/main:grid-cols-[minmax(0,1fr)_11rem_11rem]">
          <InputGroup className="col-span-2 h-11 bg-secondary-background @min-[40rem]/main:col-span-1">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              ref={search}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your quizzes"
              aria-label="Search your quizzes"
              className="font-semibold"
            />
            <InputGroupAddon align="inline-end">
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  data-no-vfx
                  onClick={() => {
                    setQuery("")
                    search.current?.focus()
                  }}
                  className="grid size-6 place-items-center rounded-md hover:bg-foreground/10"
                >
                  <XIcon className="size-4" />
                </button>
              ) : (
                <Kbd className="hidden sm:inline-flex">/</Kbd>
              )}
            </InputGroupAddon>
          </InputGroup>
          <Select value={difficulty} onValueChange={(v) => setDifficulty(v ?? "all")} items={DIFF_ITEMS}>
            <SelectTrigger className="h-11 min-w-0 bg-secondary-background font-bold whitespace-nowrap" aria-label="Filter by difficulty">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(DIFF_ITEMS).map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v ?? "newest")} items={SORT_ITEMS}>
            <SelectTrigger className="h-11 min-w-0 bg-secondary-background font-bold whitespace-nowrap" aria-label="Sort quizzes">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORT_ITEMS).map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {quizzes.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-2xl border-2 border-dashed border-border bg-surface/70 px-5 py-10 text-center">
          <span className="grid size-14 place-items-center rounded-xl border-2 border-border bg-periwinkle shadow-shadow">
            <LayersIcon className="size-7" />
          </span>
          <p className="mt-4 text-lg font-semibold">No quizzes yet</p>
          <p className="mt-1 max-w-sm text-sm font-medium text-foreground/70">
            Upload your notes and CramRumble writes 5 to 30 questions you can play solo or with friends.
          </p>
          <Button className="mt-5 font-semibold" onClick={onCreate}>
            <PlusIcon /> Make your first quiz
          </Button>
        </div>
      ) : shown.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-2xl border-2 border-dashed border-border bg-surface/70 px-5 py-10 text-center">
          <p className="text-lg font-semibold break-words">
            Nothing matches{query.trim() ? ` "${query.trim()}"` : " that filter"}
          </p>
          <p className="mt-1 text-sm font-medium text-foreground/70">Try another word or clear the filters.</p>
          <Button variant="neutral" className="mt-4 font-bold" onClick={clear}>
            Clear filters
          </Button>
        </div>
      ) : (
        <motion.ul className="mt-4 grid grid-cols-1 gap-4 @min-[34rem]/main:grid-cols-2 @min-[68rem]/main:grid-cols-3" aria-live={filtered ? "polite" : undefined}>
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((quiz) => (
              <QuizCard
                key={quiz._id}
                quiz={quiz}
                fresh={quiz._id === freshId}
                notesById={notesById}
                onHost={onHost}
                onDelete={setTarget}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <AlertDialog open={!!target} onOpenChange={(open) => !open && !deleting && setTarget(null)}>
        <AlertDialogContent className="bg-surface">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold">Delete this quiz?</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              "{target?.title}" and its {target?.questionCount} questions will be removed. This can't be undone. Past
              match results stay in your history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Keep it</AlertDialogCancel>
            <Button className="bg-tomato font-semibold text-white" disabled={deleting} onClick={confirmDelete}>
              <Trash2Icon /> {deleting ? "Deleting…" : "Delete quiz"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
