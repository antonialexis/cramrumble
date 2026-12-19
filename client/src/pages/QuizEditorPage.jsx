import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { Segmented } from "@/components/account/Segmented"
import { HostDialog } from "@/components/dashboard/Dialogs"
import { DIFFICULTY } from "@/components/dashboard/format"
import { errorCopy } from "@/components/dashboard/useDashboardData"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  FileTextIcon,
  RadioTowerIcon,
  RefreshCwIcon,
} from "@/components/icons"
import {
  blankQuestion,
  copyQuestion,
  detailErrors,
  fingerprint,
  isBlocking,
  LIMITS,
  questionErrors,
  toDraft,
  toPayload,
} from "@/components/editor/draft"
import { QuestionForm } from "@/components/editor/QuestionForm"
import { QuestionList, QuestionStrip } from "@/components/editor/QuestionList"
import { LogoMark } from "@/components/landing/Logo"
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
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { createQuiz, fetchQuiz, updateQuiz } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { Link, navigate } from "@/lib/router"
import { cn } from "@/lib/utils"

const DIFF_OPTIONS = Object.entries(DIFFICULTY).map(([value, d]) => ({ value, label: d.label }))
// Fixed accents (not theme surfaces), so the chip reads the same in light and dark.
const DIFF_CHIP = { easy: "bg-lime text-ink", medium: "bg-main text-ink", hard: "bg-tomato text-white", mixed: "bg-periwinkle text-ink" }

function SaveState({ state }) {
  const reduce = useReducedMotion()
  const look = {
    saved: { icon: <CheckIcon className="size-3.5" strokeWidth={3} />, text: "Saved", cls: "bg-lime text-ink" },
    dirty: { icon: <span className="size-2 rounded-full bg-tomato" />, text: "Unsaved changes", cls: "bg-surface" },
    saving: { icon: <RefreshCwIcon className="size-3.5 animate-spin" />, text: "Saving…", cls: "bg-main text-ink" },
    new: { icon: <span className="size-2 rounded-full border-2 border-border" />, text: "Not saved yet", cls: "bg-surface" },
  }[state]
  return (
    <span role="status" aria-live="polite" className="hidden min-w-0 md:block">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className={cn("flex h-9 items-center gap-1.5 rounded-full border-2 border-border px-3 text-xs font-bold whitespace-nowrap", look.cls)}
        >
          {look.icon}
          {look.text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** Description and difficulty: secondary to the questions, so folded away once a quiz exists. */
function DetailsBar({ draft, errors, showErrors, open, onOpen, onChange, fromNote }) {
  const reduce = useReducedMotion()
  const diff = DIFFICULTY[draft.difficulty]
  return (
    <section className="rounded-2xl border-2 border-border bg-surface shadow-shadow">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="quiz-details"
        data-no-vfx
        onClick={() => onOpen(!open)}
        className="flex w-full min-w-0 items-center gap-3 rounded-2xl px-4 py-3 text-left"
      >
        <span className="font-semibold">Quiz details</span>
        <span className={cn("shrink-0 rounded-full border-2 border-border px-2 text-xs leading-5 font-bold", DIFF_CHIP[draft.difficulty])}>{diff.label}</span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground/60">
          {draft.description.trim() || "No description"}
        </span>
        <ChevronDownIcon className={cn("size-4 shrink-0 transition-transform duration-300 ease-(--ease-out-strong)", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="quiz-details"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="grid gap-4 border-t-2 border-border p-4 @min-[44rem]/main:grid-cols-[minmax(0,1fr)_21rem]">
              <div className="flex min-w-0 flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="quiz-description" className="font-bold">
                    Description
                  </label>
                  <span className={cn("text-xs font-bold tabular", draft.description.trim().length > LIMITS.description ? "text-danger" : "text-foreground/50")}>
                    {draft.description.trim().length} / {LIMITS.description}
                  </span>
                </div>
                <textarea
                  id="quiz-description"
                  value={draft.description}
                  rows={2}
                  placeholder="What's it about? Shown on the quiz card."
                  aria-invalid={showErrors && errors.description ? true : undefined}
                  onChange={(e) => onChange({ description: e.target.value })}
                  className="w-full resize-none rounded-xl border-2 border-border bg-secondary-background px-3 py-2.5 font-medium outline-none [field-sizing:content] placeholder:text-foreground/45 focus-visible:bg-surface focus-visible:shadow-brutal-sm focus-visible:outline-none aria-invalid:border-tomato"
                />
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <span id="quiz-difficulty" className="font-bold">
                  Difficulty
                </span>
                <Segmented size="sm" label="Difficulty" value={draft.difficulty} onChange={(difficulty) => onChange({ difficulty })} options={DIFF_OPTIONS} />
                <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground/60">
                  <FileTextIcon className="size-3.5 shrink-0" />
                  <span className="truncate">{fromNote ? "Generated from your notes" : "Written by hand"}</span>
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function EditorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the quiz" className="grid gap-5 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
      <Skeleton className="hidden h-[70dvh] rounded-2xl lg:block" />
      <div className="flex flex-col gap-5">
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-[60dvh] rounded-2xl" />
      </div>
    </div>
  )
}

function LoadError({ error, onRetry }) {
  const gone = error?.code === "NOT_FOUND" || error?.code === "FORBIDDEN"
  return (
    <div role="alert" className="mx-auto mt-10 flex max-w-lg flex-col items-start gap-3 rounded-2xl border-2 border-border bg-surface p-6 shadow-brutal-lg">
      <span className="grid size-11 place-items-center rounded-xl border-2 border-border bg-tomato text-white">
        <AlertCircleIcon className="size-5" />
      </span>
      <h1 className="text-2xl font-semibold">{gone ? "This quiz isn't here" : "The quiz didn't load"}</h1>
      <p className="font-medium text-foreground/75">
        {gone ? "It may have been deleted, or it belongs to another account." : errorCopy(error)}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant={gone ? "default" : "neutral"} className="font-semibold" render={<Link to="/dashboard" />} nativeButton={false}>
          <ArrowLeftIcon /> Back to dashboard
        </Button>
        {!gone && (
          <Button className="font-semibold" onClick={onRetry}>
            <RefreshCwIcon /> Try again
          </Button>
        )}
      </div>
    </div>
  )
}

function Editor({ token, quizId }) {
  const isNew = !quizId
  const [load, setLoad] = useState({ status: isNew ? "ready" : "loading", error: null, quiz: null, attempt: 0 })
  const [draft, setDraft] = useState(() => (isNew ? toDraft(null) : null))
  const [saved, setSaved] = useState(null)
  const [activeKey, setActiveKey] = useState(() => draft?.questions[0].key ?? null)
  const [direction, setDirection] = useState(1)
  const [showErrors, setShowErrors] = useState(false)
  const [saving, setSaving] = useState(false)
  const [details, setDetails] = useState(isNew)
  const [leaving, setLeaving] = useState(false)
  const [hosting, setHosting] = useState(false)
  const titleRef = useRef(null)

  useEffect(() => {
    if (isNew) return
    let cancelled = false
    fetchQuiz(token, quizId)
      .then(({ quiz }) => {
        if (cancelled) return
        const d = toDraft(quiz)
        setDraft(d)
        setSaved(fingerprint(d))
        setActiveKey(d.questions[0].key)
        setLoad({ status: "ready", error: null, quiz, attempt: 0 })
      })
      .catch((error) => !cancelled && setLoad((l) => ({ ...l, status: "error", error })))
    return () => {
      cancelled = true
    }
  }, [token, quizId, isNew, load.attempt])

  useEffect(() => {
    document.title = `${draft?.title.trim() || (isNew ? "New quiz" : "Edit quiz")} · CramRumble`
  }, [draft?.title, isNew])

  const dirty = draft ? isNew || fingerprint(draft) !== saved : false

  // Leaving the page with unsaved work asks first.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty])

  const errorsByKey = useMemo(() => new Map(draft?.questions.map((q) => [q.key, questionErrors(q)]) ?? []), [draft?.questions])
  const invalidKeys = useMemo(() => {
    const s = new Set()
    draft?.questions.forEach((q) => {
      if ((showErrors || q.touched) && isBlocking(errorsByKey.get(q.key))) s.add(q.key)
    })
    return s
  }, [draft?.questions, errorsByKey, showErrors])
  const topics = useMemo(
    () => [...new Set(draft?.questions.map((q) => q.topic.trim()).filter(Boolean) ?? [])].sort((a, b) => a.localeCompare(b)),
    [draft?.questions],
  )
  const dErrors = draft ? detailErrors(draft) : {}

  const index = draft ? Math.max(0, draft.questions.findIndex((q) => q.key === activeKey)) : 0
  const question = draft?.questions[index]
  const total = draft?.questions.length ?? 0
  const canAdd = total < LIMITS.maxQuestions

  const go = useCallback(
    (key) => {
      if (!draft) return
      const to = draft.questions.findIndex((q) => q.key === key)
      setDirection(to >= index ? 1 : -1)
      setActiveKey(key)
    },
    [draft, index],
  )
  const step = useCallback(
    (d) => {
      const next = draft?.questions[index + d]
      if (next) go(next.key)
    },
    [draft, index, go],
  )

  const patchQuestion = (changes) =>
    setDraft((d) => ({ ...d, questions: d.questions.map((q) => (q.key === activeKey ? { ...q, ...changes } : q)) }))
  const patchDetails = (changes) => setDraft((d) => ({ ...d, ...changes }))
  const touch = () => patchQuestion({ touched: true })

  const insertAt = (at, q) => {
    setDraft((d) => {
      const qs = [...d.questions]
      qs.splice(at, 0, q)
      return { ...d, questions: qs }
    })
    setDirection(1)
    setActiveKey(q.key)
  }
  const add = () => canAdd && insertAt(index + 1, blankQuestion(question?.topic.trim() ?? ""))
  const duplicate = () => canAdd && insertAt(index + 1, copyQuestion(question))

  const remove = () => {
    if (total <= 1) return
    const at = index
    const gone = question
    const neighbour = draft.questions[at + 1] ?? draft.questions[at - 1]
    setDraft((d) => ({ ...d, questions: d.questions.filter((q) => q.key !== gone.key) }))
    setDirection(draft.questions[at + 1] ? 1 : -1)
    setActiveKey(neighbour.key)
    toast.add({
      title: `Question ${at + 1} deleted`,
      description: gone.prompt.trim() ? `"${gone.prompt.trim().slice(0, 60)}${gone.prompt.trim().length > 60 ? "…" : ""}"` : undefined,
      type: "info",
      actionProps: {
        children: "Undo",
        onClick: () => {
          setDraft((d) => {
            if (d.questions.length >= LIMITS.maxQuestions || d.questions.some((q) => q.key === gone.key)) return d
            const qs = [...d.questions]
            qs.splice(Math.min(at, qs.length), 0, gone)
            return { ...d, questions: qs }
          })
          setActiveKey(gone.key)
        },
      },
    })
  }

  const move = (d) => {
    const to = index + d
    if (to < 0 || to >= total) return
    setDraft((dr) => {
      const qs = [...dr.questions]
      const [q] = qs.splice(index, 1)
      qs.splice(to, 0, q)
      return { ...dr, questions: qs }
    })
  }

  const reorder = (keys) =>
    setDraft((d) => {
      const byKey = new Map(d.questions.map((q) => [q.key, q]))
      return { ...d, questions: keys.map((k) => byKey.get(k)) }
    })

  /** Validates, then POSTs (new) or PUTs (existing). Resolves to the saved quiz, or null. */
  const save = useCallback(async () => {
    if (!draft || saving) return null
    if (!dirty && !isNew) return load.quiz
    const firstBad = draft.questions.find((q) => isBlocking(questionErrors(q)))
    const detailsBad = Object.keys(detailErrors(draft)).length > 0
    if (firstBad || detailsBad) {
      setShowErrors(true)
      const count = draft.questions.filter((q) => isBlocking(questionErrors(q))).length
      if (detailsBad && !draft.title.trim()) titleRef.current?.focus()
      else if (detailsBad) setDetails(true)
      if (firstBad) go(firstBad.key)
      toast.add({
        title: "Not saved yet",
        description: firstBad
          ? `${count} question${count === 1 ? " needs" : "s need"} finishing. They're marked in red.`
          : detailErrors(draft).title ?? detailErrors(draft).description,
        type: "error",
      })
      return null
    }
    setSaving(true)
    try {
      const body = toPayload(draft)
      const { quiz } = isNew ? await createQuiz(token, body) : await updateQuiz(token, quizId, body)
      // Keep local keys (and the open question); adopt server ids for new questions.
      const next = {
        ...draft,
        questions: draft.questions.map((q, i) => ({ ...q, _id: quiz.questions[i]?._id ?? q._id, touched: false })),
      }
      setDraft(next)
      setSaved(fingerprint(next))
      setShowErrors(false)
      setLoad((l) => ({ ...l, quiz }))
      if (isNew) {
        toast.add({ title: "Quiz created", description: `"${quiz.title}" is in your library.`, type: "success" })
        navigate(`/quizzes/${quiz._id}/edit`, { replace: true })
      } else {
        toast.add({ title: "Saved", description: `${quiz.questions.length} questions in "${quiz.title}".`, type: "success" })
      }
      return quiz
    } catch (err) {
      if (err.code === "UNAUTHORIZED") navigate("/login")
      toast.add({
        title: "Couldn't save",
        description: err.code === "VALIDATION_ERROR" ? err.message : errorCopy(err),
        type: "error",
      })
      return null
    } finally {
      setSaving(false)
    }
  }, [draft, saving, dirty, isNew, load.quiz, token, quizId, go])

  // Ctrl/Cmd+S saves; Alt+Up/Down moves between questions.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault()
        save()
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault()
        step(e.key === "ArrowUp" ? -1 : 1)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [save, step])

  const back = () => (dirty ? setLeaving(true) : navigate("/dashboard"))

  const host = async () => {
    const quiz = dirty ? await save() : load.quiz
    if (quiz) setHosting(true)
  }

  const saveState = saving ? "saving" : isNew ? "new" : dirty ? "dirty" : "saved"
  const titleError = showErrors && dErrors.title

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[90rem] px-3 pb-16 sm:px-5">
      <div className="sticky top-0 z-30 pt-3 pb-2 before:pointer-events-none before:absolute before:-inset-x-6 before:top-0 before:-z-10 before:h-full before:bg-saffron">
        <motion.header
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="flex min-w-0 items-center gap-2 rounded-2xl border-2 border-border bg-surface p-2 shadow-shadow sm:gap-3 sm:px-3"
        >
          <Button variant="neutral" size="icon" className="shrink-0" aria-label="Back to dashboard" data-vfx="mini" onClick={back}>
            <ArrowLeftIcon />
          </Button>
          <LogoMark alt="" className="hidden size-9 sm:block" />
          <div className="min-w-0 flex-1">
            <label htmlFor="quiz-title" className="sr-only">
              Quiz title
            </label>
            <input
              id="quiz-title"
              ref={titleRef}
              value={draft?.title ?? ""}
              disabled={!draft}
              maxLength={LIMITS.title + 20}
              placeholder="Name your quiz"
              autoComplete="off"
              aria-invalid={titleError ? true : undefined}
              aria-describedby="quiz-title-sub"
              onChange={(e) => patchDetails({ title: e.target.value })}
              className="-mx-1 w-full min-w-0 rounded-md bg-transparent px-1 text-base leading-tight font-semibold outline-none placeholder:text-foreground/40 hover:bg-secondary-background focus-visible:bg-secondary-background focus-visible:outline-2 focus-visible:outline-offset-0 aria-invalid:bg-danger-soft/50 sm:text-xl"
            />
            <p id="quiz-title-sub" className={cn("truncate text-xs font-bold", titleError ? "text-danger" : "text-foreground/60")}>
              {titleError || (draft ? `${total} question${total === 1 ? "" : "s"} · ${DIFFICULTY[draft.difficulty].label}` : "Loading…")}
            </p>
          </div>
          <SaveState state={saveState} />
          {!isNew && (
            <Button variant="neutral" className="shrink-0 px-3 font-bold" aria-label="Host this quiz" disabled={!draft || saving} onClick={host}>
              <RadioTowerIcon />
              <span className="hidden min-[480px]:inline">Host</span>
            </Button>
          )}
          <Button className="shrink-0 px-3 font-semibold" disabled={!draft || saving || (!dirty && !isNew)} onClick={save}>
            {saving ? <RefreshCwIcon className="animate-spin" /> : <CheckIcon />}
            <span>{isNew ? "Create" : "Save"}</span>
            <Kbd className="ml-1 hidden border-ink/30 bg-ink/10 text-ink lg:inline-flex">Ctrl S</Kbd>
          </Button>
        </motion.header>
      </div>

      <main id="main" className="@container/main mt-3">
        {load.status === "loading" && <EditorSkeleton />}
        {load.status === "error" && <LoadError error={load.error} onRetry={() => setLoad((l) => ({ ...l, status: "loading", attempt: l.attempt + 1 }))} />}
        {load.status === "ready" && draft && question && (
          <div className="grid items-start gap-5 lg:grid-cols-[18.5rem_minmax(0,1fr)]">
            <motion.aside
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ ...SPRING, delay: 0.05 }}
              className="sticky top-[5.75rem] hidden h-[calc(100dvh-7rem)] min-h-0 lg:flex lg:flex-col"
            >
              <QuestionList
                questions={draft.questions}
                activeKey={question.key}
                invalidKeys={invalidKeys}
                onSelect={go}
                onReorder={reorder}
                onAdd={add}
              />
            </motion.aside>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.08 }}
              className="flex min-w-0 flex-col gap-4"
            >
              <div className="lg:hidden">
                <QuestionStrip questions={draft.questions} activeKey={question.key} invalidKeys={invalidKeys} onSelect={go} onAdd={add} />
              </div>
              <DetailsBar
                draft={draft}
                errors={dErrors}
                showErrors={showErrors}
                open={details}
                onOpen={setDetails}
                onChange={patchDetails}
                fromNote={!!load.quiz?.noteId}
              />
              <QuestionForm
                question={question}
                index={index}
                total={total}
                direction={direction}
                errors={errorsByKey.get(question.key) ?? {}}
                showErrors={showErrors}
                topics={topics}
                canAdd={canAdd}
                onChange={patchQuestion}
                onTouch={touch}
                onPrev={() => step(-1)}
                onNext={() => step(1)}
                onAdd={add}
                onDuplicate={duplicate}
                onDelete={remove}
                onMove={move}
              />
            </motion.div>
          </div>
        )}
      </main>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent className="bg-surface">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold">Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              {isNew ? "This quiz hasn't been created yet. Leaving throws it away." : "Your latest edits aren't saved. Leaving throws them away."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <Button variant="neutral" className="font-bold" onClick={() => navigate("/dashboard")}>
              Discard
            </Button>
            <Button
              className="font-semibold"
              disabled={saving}
              onClick={async () => {
                setLeaving(false)
                if (await save()) navigate("/dashboard")
              }}
            >
              <CheckIcon /> Save and leave
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {load.quiz && (
        <HostDialog
          key={hosting ? "open" : "shut"}
          open={hosting}
          onOpenChange={setHosting}
          start={{ quizId: load.quiz._id }}
          quizzes={[{ _id: load.quiz._id, title: load.quiz.title, questionCount: load.quiz.questions.length }]}
          onNeedQuiz={() => setHosting(false)}
        />
      )}
    </div>
  )
}

/** `/quizzes/new` and `/quizzes/:id/edit`. Owner-only: guests go to log in. */
export function QuizEditorPage({ quizId }) {
  const { token, status } = useAuth()
  useEffect(() => {
    if (status === "guest") navigate("/login", { replace: true })
  }, [status])
  if (status !== "authed")
    return (
      <div className="mx-auto max-w-[90rem] px-3 pt-3 sm:px-5">
        <Skeleton className="mb-5 h-16 rounded-2xl" />
        <EditorSkeleton />
      </div>
    )
  return <Editor key={quizId ?? "new"} token={token} quizId={quizId} />
}
