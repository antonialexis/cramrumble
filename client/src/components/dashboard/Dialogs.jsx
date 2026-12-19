import { useId, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronsUpDownIcon,
  ClipboardPasteIcon,
  FileTextIcon,
  FolderOpenIcon,
  RadioTowerIcon,
  SparklesIcon,
  TicketIcon,
  UploadIcon,
  XIcon,
} from "@/components/icons"

import { EASE_OUT, SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "@/components/ui/attachment"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { createNote, generateQuiz } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { createRoom, joinRoom, roomError } from "@/lib/room"
import { navigate } from "@/lib/router"
import { MODE_TONE } from "@/components/room/constants"
import { isValidRoomCode } from "@/lib/scoring"
import { cn } from "@/lib/utils"

import { DIFFICULTY, formatNumber, MODES, shortDate } from "./format"
import { errorCopy } from "./useDashboardData"

const MAX_WORDS = 5000
const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
const countWords = (t) => t.trim().split(/\s+/).filter(Boolean).length
const sizeLabel = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

const PRESSED = {
  easy: "data-pressed:bg-lime",
  medium: "data-pressed:bg-saffron",
  hard: "data-pressed:bg-tomato data-pressed:text-white",
  mixed: "data-pressed:bg-periwinkle",
}

const shell = "max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain bg-surface p-5 sm:max-w-xl sm:p-6"

function FormError({ error }) {
  return (
    <AnimatePresence initial={false}>
      {error && (
        <motion.p
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="flex items-start gap-2 rounded-lg border-2 border-border bg-tomato/15 px-3 py-2 text-sm font-semibold text-danger"
        >
          <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{error}</span>
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/** Segmented control for the three ways to bring notes in. */
function SourceTabs({ value, onChange, hasSaved }) {
  const reduce = useReducedMotion()
  const tabs = [
    ["file", "Upload", UploadIcon],
    ["text", "Paste", ClipboardPasteIcon],
    ...(hasSaved ? [["saved", "Saved", FolderOpenIcon]] : []),
  ]
  return (
    <div role="tablist" aria-label="Where are your notes?" className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border-2 border-border bg-secondary-background p-1">
      {tabs.map(([id, label, Icon]) => {
        const on = value === id
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            data-no-vfx
            onClick={() => onChange(id)}
            className={cn(
              "relative flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
              on && "text-main-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId="source-tab"
                transition={reduce ? { duration: 0 } : SPRING}
                className="absolute inset-0 rounded-lg border-2 border-border bg-main shadow-shadow"
              />
            )}
            <Icon className="relative size-4 shrink-0" />
            <span className="relative truncate">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

function DropZone({ file, onFile, onError }) {
  const [over, setOver] = useState(false)
  const input = useRef(null)
  const pick = (f) => {
    if (!f) return
    if (f.size > MAX_BYTES) return onError("That file is over 10 MB. Try a smaller export.")
    onError(null)
    onFile(f)
  }
  if (file)
    return (
      <Attachment className="w-full bg-secondary-background shadow-shadow">
        <AttachmentMedia className="size-11 w-11 bg-lime">
          <FileTextIcon className="size-5" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle title={file.name}>{file.name}</AttachmentTitle>
          <AttachmentDescription className="text-muted">{sizeLabel(file.size)} · ready</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction aria-label="Remove file" data-vfx="mini" className="size-8" onClick={() => onFile(null)}>
            <XIcon />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    )
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        pick(e.dataTransfer.files?.[0])
      }}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-8 text-center transition-[background-color,scale] duration-200 ease-(--ease-out-strong) has-focus-visible:ring-2 has-focus-visible:ring-ring",
        over ? "scale-[1.01] bg-main/60" : "bg-secondary-background hover:bg-main/25",
      )}
    >
      <motion.span
        animate={over ? { y: -4, rotate: -6 } : { y: 0, rotate: 0 }}
        transition={SPRING}
        className="grid size-12 place-items-center rounded-xl border-2 border-border bg-main shadow-shadow"
      >
        <UploadIcon className="size-6" />
      </motion.span>
      <span className="font-semibold">{over ? "Drop it here" : "Drop a file or tap to browse"}</span>
      <span className="text-xs font-semibold text-foreground/65">PDF, DOCX or TXT · up to 10 MB · 5,000 words</span>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0])
          e.target.value = ""
        }}
      />
    </label>
  )
}

function SavedNotes({ notes, value, onChange }) {
  return (
    <ul role="radiogroup" aria-label="Saved notes" className="flex max-h-64 flex-col gap-2 overflow-y-auto p-0.5">
      {notes.map((n) => {
        const on = value === n._id
        return (
          <li key={n._id}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              data-no-vfx
              onClick={() => onChange(n._id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border-2 border-border p-2.5 text-left outline-none transition-[background-color,translate] duration-150 focus-visible:ring-2 focus-visible:ring-ring",
                on ? "bg-main" : "bg-secondary-background hover:-translate-y-0.5",
              )}
            >
              <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 border-border", on ? "bg-ink text-main" : "bg-surface")}>
                {on && <CheckIcon className="size-3.5" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{n.title}</span>
                <span className="block text-xs font-semibold text-foreground/65">
                  {formatNumber(n.wordCount)} words · {shortDate(n.createdAt)}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Animated stand-in while Gemini writes the questions. */
function Generating({ count, title }) {
  const reduce = useReducedMotion()
  return (
    <div className="flex flex-col items-center py-6 text-center" role="status" aria-live="polite">
      <div className="relative h-28 w-40" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className={cn(
              "absolute inset-x-4 top-4 h-20 rounded-xl border-2 border-border shadow-shadow",
              ["bg-periwinkle", "bg-lime", "bg-surface"][i],
            )}
            initial={{ y: 0, rotate: 0 }}
            animate={
              reduce
                ? { rotate: (i - 1) * 6 }
                : { y: [0, -10, 0], rotate: [(i - 1) * 6, (i - 1) * 6 + 4, (i - 1) * 6] }
            }
            transition={reduce ? undefined : { duration: 1.4, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
          >
            {i === 2 && (
              <div className="p-3">
                <div className="h-2 w-3/4 rounded-full bg-ink" />
                <div className="mt-2 grid grid-cols-2 gap-1">
                  {[0, 1, 2, 3].map((k) => (
                    <div key={k} className="h-3.5 rounded-[4px] border-2 border-border bg-secondary-background" />
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ))}
      </div>
      <p className="mt-4 text-lg font-semibold">Writing {count} questions…</p>
      <p className="mt-1 max-w-xs text-sm font-medium break-words text-foreground/70">
        Reading "{title}" and picking what's worth testing. This takes a few seconds.
      </p>
    </div>
  )
}

/**
 * Notes in (§4.3 POST /api/notes) → quiz out (§4.4 POST /api/quizzes/generate).
 * `start` picks the first screen: { tab: "file" | "text" | "saved", note? }.
 * The parent remounts it (new `key`) on every open, so each visit starts clean.
 */
export function CreateQuizDialog({ open, onOpenChange, start, token, notes, onNoteCreated, onQuizCreated }) {
  const ids = useId()
  const [step, setStep] = useState(start?.note ? "generate" : "source")
  const [tab, setTab] = useState(start?.tab === "saved" && !notes.length ? "file" : (start?.tab ?? "file"))
  const [file, setFile] = useState(null)
  const [fileTitle, setFileTitle] = useState("")
  const [text, setText] = useState("")
  const [textTitle, setTextTitle] = useState("")
  const [savedId, setSavedId] = useState(start?.note?._id ?? notes[0]?._id ?? null)
  const [note, setNote] = useState(start?.note ?? null)
  const [quizTitle, setQuizTitle] = useState("")
  const [count, setCount] = useState([10])
  const [difficulty, setDifficulty] = useState(["mixed"])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const words = countWords(text)
  const tooLong = words > MAX_WORDS
  const canContinue =
    tab === "file" ? !!file : tab === "text" ? words > 0 && !tooLong && textTitle.trim().length > 0 : !!savedId

  const goGenerate = async () => {
    setError(null)
    if (tab === "saved") {
      setNote(notes.find((n) => n._id === savedId))
      setStep("generate")
      return
    }
    setBusy(true)
    try {
      const { note: created } =
        tab === "file"
          ? await createNote(token, { file, title: fileTitle.trim() || undefined })
          : await createNote(token, { title: textTitle.trim(), text })
      onNoteCreated(created)
      setNote(created)
      setStep("generate")
    } catch (err) {
      setError(errorCopy(err))
    } finally {
      setBusy(false)
    }
  }

  const runGenerate = async () => {
    setError(null)
    setBusy(true)
    setStep("working")
    try {
      const { quiz } = await generateQuiz(token, {
        noteId: note._id,
        title: quizTitle.trim() || undefined,
        questionCount: count[0],
        difficulty: difficulty[0],
      })
      onQuizCreated(quiz)
      toast.add({
        title: "Quiz ready",
        description: `"${quiz.title}" has ${quiz.questions.length} questions.`,
        type: "success",
        actionProps: { children: "Review questions", onClick: () => navigate(`/quizzes/${quiz._id}/edit`) },
      })
      onOpenChange(false)
    } catch (err) {
      setError(errorCopy(err))
      setStep("generate")
    } finally {
      setBusy(false)
    }
  }

  const titles = {
    source: ["Bring your notes", "Upload a file, paste text, or reuse notes you've saved."],
    generate: ["Tune your quiz", "Pick how many questions and how hard. You can host it in any mode."],
    working: ["Generating", "Hang tight."],
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className={shell}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-2xl font-semibold">{titles[step][0]}</DialogTitle>
          <DialogDescription className="font-medium text-foreground/70">{titles[step][1]}</DialogDescription>
        </DialogHeader>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: step === "source" ? -16 : 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: step === "source" ? 16 : -16 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="flex min-w-0 flex-col gap-4"
          >
            {step === "source" && (
              <>
                <SourceTabs value={tab} onChange={(t) => {
                    setTab(t)
                    setError(null)
                  }} hasSaved={notes.length > 0} />
                {tab === "file" && (
                  <>
                    <DropZone file={file} onFile={setFile} onError={setError} />
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`${ids}-ft`} className="font-bold">
                        Title <span className="font-medium text-foreground/60">(optional)</span>
                      </Label>
                      <Input
                        id={`${ids}-ft`}
                        value={fileTitle}
                        maxLength={120}
                        onChange={(e) => setFileTitle(e.target.value)}
                        placeholder={file ? file.name.replace(/\.[^.]+$/, "") : "Defaults to the file name"}
                        className="bg-secondary-background"
                      />
                    </div>
                  </>
                )}
                {tab === "text" && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`${ids}-tt`} className="font-bold">
                        Title
                      </Label>
                      <Input
                        id={`${ids}-tt`}
                        value={textTitle}
                        maxLength={120}
                        onChange={(e) => setTextTitle(e.target.value)}
                        placeholder="e.g. Bio 101 · Week 6"
                        className="bg-secondary-background"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <Label htmlFor={`${ids}-tx`} className="font-bold">
                          Notes
                        </Label>
                        <span
                          id={`${ids}-wc`}
                          className={cn("text-xs font-bold tabular", tooLong ? "text-danger" : "text-foreground/60")}
                        >
                          {formatNumber(words)} / {formatNumber(MAX_WORDS)} words
                        </span>
                      </div>
                      <Textarea
                        id={`${ids}-tx`}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        aria-describedby={`${ids}-wc`}
                        aria-invalid={tooLong || undefined}
                        rows={7}
                        placeholder="Paste lecture notes, a chapter summary, anything you need to remember."
                        className="max-h-[40dvh] min-h-36 resize-y bg-secondary-background"
                      />
                      <div className="h-1.5 overflow-hidden rounded-full border-2 border-border bg-secondary-background" aria-hidden="true">
                        <div
                          className={cn("h-full transition-[width,background-color] duration-300 ease-(--ease-out-strong)", tooLong ? "bg-tomato" : "bg-grass")}
                          style={{ width: `${Math.min(100, (words / MAX_WORDS) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
                {tab === "saved" && <SavedNotes notes={notes} value={savedId} onChange={setSavedId} />}
                <FormError error={error} />
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button variant="neutral" className="font-bold" onClick={() => onOpenChange(false)} disabled={busy}>
                    Cancel
                  </Button>
                  <Button className="font-semibold" onClick={goGenerate} disabled={!canContinue || busy}>
                    {busy ? "Reading your notes…" : "Continue"} {!busy && <ArrowRightIcon />}
                  </Button>
                </div>
              </>
            )}

            {step === "generate" && note && (
              <>
                <div className="flex items-center gap-3 rounded-xl border-2 border-border bg-lime p-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border-2 border-border bg-surface">
                    <FileTextIcon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold" title={note.title}>
                      {note.title}
                    </p>
                    <p className="text-xs font-semibold">{formatNumber(note.wordCount)} words</p>
                  </div>
                  {!start?.note && (
                    <Button
                      variant="neutral"
                      size="sm"
                      className="shrink-0 px-2.5 font-bold"
                      aria-label="Change notes"
                      onClick={() => setStep("source")}
                    >
                      <ArrowLeftIcon />
                      <span className="hidden min-[420px]:inline">Change</span>
                    </Button>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`${ids}-qt`} className="font-bold">
                    Quiz title <span className="font-medium text-foreground/60">(optional)</span>
                  </Label>
                  <Input
                    id={`${ids}-qt`}
                    value={quizTitle}
                    maxLength={120}
                    onChange={(e) => setQuizTitle(e.target.value)}
                    placeholder="Leave blank and we'll name it"
                    className="bg-secondary-background"
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <Label className="font-bold">Questions</Label>
                    <motion.span
                      key={count[0]}
                      initial={{ scale: 0.85 }}
                      animate={{ scale: 1 }}
                      transition={SPRING}
                      className="rounded-md border-2 border-border bg-main px-2 text-sm font-semibold tabular"
                    >
                      {count[0]}
                    </motion.span>
                  </div>
                  <Slider
                    value={count}
                    onValueChange={(v) => setCount(Array.isArray(v) ? v : [v])}
                    min={5}
                    max={30}
                    step={1}
                    aria-label="Number of questions"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label className="font-bold">Difficulty</Label>
                  <ToggleGroup
                    value={difficulty}
                    onValueChange={(v) => v.length && setDifficulty(v)}
                    spacing={1}
                    className="grid w-full grid-cols-2 gap-2 min-[440px]:grid-cols-4"
                    aria-label="Difficulty"
                  >
                    {Object.entries(DIFFICULTY).map(([value, d]) => (
                      <ToggleGroupItem key={value} value={value} className={cn("w-full font-bold", PRESSED[value])}>
                        {d.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
                <FormError error={error} />
                <Button size="lg" className="h-12 bg-ink text-base font-semibold text-main" onClick={runGenerate} disabled={busy}>
                  <SparklesIcon className="size-5!" /> Generate {count[0]} questions
                </Button>
              </>
            )}

            {step === "working" && note && <Generating count={count[0]} title={note.title} />}
          </motion.div>
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}

const TIME_LIMITS = [
  ["10", "10s"],
  ["20", "20s"],
  ["30", "30s"],
  ["60", "60s"],
]

/** Host settings that map onto `create-room` (SPEC §5.2): quizId, mode, timeLimitSec. */
/** neobrutalism.dev Combobox: Popover + Command, searchable by quiz title. */
function QuizCombobox({ quizzes, value, onChange }) {
  const [open, setOpen] = useState(false)
  const current = quizzes.find((q) => q._id === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="neutral"
            role="combobox"
            aria-expanded={open}
            aria-label="Quiz"
            className="h-11 w-full min-w-0 justify-between gap-3 px-3 text-left"
          />
        }
      >
        <span className="min-w-0 truncate">{current?.title ?? "Pick a quiz"}</span>
        <ChevronsUpDownIcon className="size-4 shrink-0" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) max-w-[calc(100vw-2rem)] p-0">
        <Command>
          <CommandInput placeholder="Search quizzes" />
          <CommandList>
            <CommandEmpty>No quiz with that name.</CommandEmpty>
            <CommandGroup>
              {quizzes.map((q) => (
                <CommandItem
                  key={q._id}
                  value={`${q.title} ${q._id}`}
                  onSelect={() => {
                    onChange(q._id)
                    setOpen(false)
                  }}
                  className="min-w-0"
                >
                  <CheckIcon className={cn("size-4 shrink-0", q._id === value ? "opacity-100" : "opacity-0")} />
                  <span className="min-w-0 flex-1 truncate">{q.title}</span>
                  <span className="shrink-0 text-xs tabular">{q.questionCount}Q</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function HostDialog({ open, onOpenChange, start, quizzes, onNeedQuiz }) {
  const reduce = useReducedMotion()
  const [quizId, setQuizId] = useState(start?.quizId ?? quizzes[0]?._id ?? null)
  const [mode, setMode] = useState(start?.mode ?? "party")
  const [limit, setLimit] = useState(["20"])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const { user, token } = useAuth()

  const quiz = quizzes.find((q) => q._id === quizId)

  // SPEC §5.2 create-room; the lobby takes over from there.
  const create = async () => {
    const timeLimitSec = mode === "cram" ? null : Number(limit[0])
    setBusy(true)
    setError(null)
    try {
      const code = await createRoom({ token, quizId, mode, timeLimitSec, displayName: user?.username })
      onOpenChange(false)
      navigate(`/room/${code}`)
    } catch (err) {
      setError(roomError(err))
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={shell}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-2xl font-semibold">Host a room</DialogTitle>
          <DialogDescription className="font-medium text-foreground/70">
            Pick a quiz and a mode. Friends join with a 6-character code, no account needed.
          </DialogDescription>
        </DialogHeader>

        {quizzes.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border-2 border-dashed border-border p-4">
            <p className="font-bold">You need a quiz before you can host.</p>
            <Button className="font-semibold" onClick={onNeedQuiz}>
              <UploadIcon /> Make one from your notes
            </Button>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label className="font-bold">Quiz</Label>
              <QuizCombobox quizzes={quizzes} value={quizId} onChange={setQuizId} />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold">Mode</legend>
              <div role="radiogroup" aria-label="Mode" className="grid gap-2 sm:grid-cols-3">
                {Object.entries(MODES).map(([value, m]) => {
                  const on = mode === value
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      data-no-vfx
                      onClick={() => setMode(value)}
                      className={cn(
                        "relative flex items-center gap-3 rounded-xl border-2 border-border p-3 text-left outline-none transition-[translate,box-shadow,background-color] duration-200 ease-(--ease-out-strong) focus-visible:ring-2 focus-visible:ring-ring sm:flex-col sm:items-start sm:gap-2",
                        on ? cn(MODE_TONE[value], "text-ink shadow-shadow") : "bg-secondary-background hover:-translate-y-0.5",
                      )}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg border-2 border-border bg-surface text-foreground">
                        <m.icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{m.label}</span>
                        <span className={cn("block text-xs leading-snug font-semibold", on ? "text-ink/75" : "text-foreground/70")}>{m.blurb}</span>
                      </span>
                      {on && (
                        <motion.span
                          initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={SPRING}
                          className="absolute top-2 right-2 grid size-5 place-items-center rounded-full border-2 border-border bg-ink text-main"
                        >
                          <CheckIcon className="size-3" strokeWidth={3} />
                        </motion.span>
                      )}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label className="font-bold">Time per question</Label>
                {mode === "cram" && <span className="text-xs font-bold text-foreground/60">Cram has no timer</span>}
              </div>
              <ToggleGroup
                disabled={mode === "cram"}
                value={limit}
                onValueChange={(v) => v.length && setLimit(v)}
                spacing={1}
                className="grid w-full grid-cols-4 gap-2"
                aria-label="Time per question"
              >
                {TIME_LIMITS.map(([v, label]) => (
                  <ToggleGroupItem key={v} value={v} className="w-full px-1 text-xs font-bold data-pressed:bg-main sm:text-sm">
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            <FormError error={error} />
            <Button size="lg" className="h-12 bg-ink text-base font-semibold text-main" disabled={!quiz || busy} onClick={create}>
              <RadioTowerIcon className="size-5!" /> {busy ? "Opening the room…" : "Create room"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Room code entry (SPEC §5.2 `join-room`). */
export function JoinDialog({ open, onOpenChange }) {
  const [code, setCode] = useState("")
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const { user, token } = useAuth()

  const submit = async (e) => {
    e.preventDefault()
    if (!isValidRoomCode(code)) {
      setError("Room codes are 6 characters, like QZ7K4M.")
      return
    }
    setBusy(true)
    try {
      await joinRoom({ token, roomCode: code, displayName: user?.username })
      onOpenChange(false)
      navigate(`/room/${code}`)
    } catch (err) {
      setError(roomError(err))
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(shell, "sm:max-w-md")}>
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-2xl font-semibold">Join a room</DialogTitle>
          <DialogDescription className="font-medium text-foreground/70">
            Type the code on the host's screen.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <InputOTP
            maxLength={6}
            value={code}
            onChange={(v) => {
              setCode(v.toUpperCase())
              setError(null)
            }}
            pattern="^[A-HJ-NP-Za-hj-np-z2-9]+$"
            inputMode="text"
            autoComplete="off"
            autoFocus
            aria-label="Room code"
            aria-invalid={error ? true : undefined}
            containerClassName="justify-center"
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot key={i} index={i} className="size-10 bg-secondary-background text-base font-semibold min-[400px]:size-12 min-[400px]:text-lg" />
              ))}
            </InputOTPGroup>
          </InputOTP>
          <FormError error={error} />
          <Button type="submit" size="lg" className="h-12 text-base font-bold" disabled={code.length < 6 || busy}>
            <TicketIcon className="size-5!" /> {busy ? "Joining…" : "Join room"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
