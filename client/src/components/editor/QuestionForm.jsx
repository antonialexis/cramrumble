import { useId, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { Segmented } from "@/components/account/Segmented"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  PlusIcon,
  Trash2Icon,
} from "@/components/icons"
import { EASE_OUT, SPRING } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import { LETTERS, LIMITS } from "./draft"
import { QuestionPreview } from "./QuestionPreview"

const field =
  "w-full rounded-xl border-2 border-border bg-secondary-background px-3 py-2.5 font-medium text-foreground outline-none transition-[box-shadow,background-color] duration-150 placeholder:text-foreground/45 focus-visible:bg-surface focus-visible:shadow-brutal-sm focus-visible:outline-none aria-invalid:border-tomato aria-invalid:bg-danger-soft/40 [field-sizing:content] resize-none"

/** "123 / 500", only loud once it matters. */
function Counter({ value, max, id, always = false }) {
  const n = value.trim().length
  const near = n > max * 0.8
  if (!always && !near) return null
  return (
    <span
      id={id}
      className={cn("shrink-0 text-xs font-bold tabular", n > max ? "text-danger" : near ? "text-foreground" : "text-foreground/50")}
    >
      {n} / {max}
    </span>
  )
}

function FieldError({ id, children }) {
  return (
    <AnimatePresence initial={false}>
      {children && (
        <motion.p
          id={id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="flex items-center gap-1.5 overflow-hidden text-sm font-semibold text-danger"
        >
          <AlertCircleIcon className="size-4 shrink-0" />
          {children}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

function IconAction({ label, onClick, disabled, danger, children }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="neutral"
            size="icon"
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
            data-vfx="mini"
            className={cn("size-8 @min-[30rem]/form:size-9", danger && "hover:bg-tomato hover:text-white")}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent className="bg-ink font-bold text-cream">{label}</TooltipContent>
    </Tooltip>
  )
}

/** Four answers as a radio group: the letter chip marks the right one. Arrow keys move the mark. */
function Answers({ question, errors, show, onChange }) {
  const id = useId()
  const radios = useRef([])
  const { options, correctIndex } = question
  const reduce = useReducedMotion()

  const mark = (i) => onChange({ correctIndex: i })
  const onKey = (e, i) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!dir) return
    e.preventDefault()
    const next = (i + dir + 4) % 4
    mark(next)
    radios.current[next]?.focus()
  }
  const tabStop = correctIndex ?? 0

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p id={`${id}-label`} className="font-bold">
          Answers
        </p>
        <p id={`${id}-hint`} className="text-xs font-semibold text-foreground/60">
          Tap a letter to mark the right answer
        </p>
      </div>
      <div role="radiogroup" aria-label="Right answer" aria-describedby={`${id}-hint`} className="grid gap-3 @min-[36rem]/form:grid-cols-2">
        {options.map((text, i) => {
          const on = correctIndex === i
          const err = show && errors.options?.[i]
          return (
            <div
              key={i}
              className={cn(
                "flex min-w-0 items-start gap-2.5 rounded-xl border-2 border-border p-2 transition-[background-color,box-shadow,translate] duration-200 ease-(--ease-out-strong) focus-within:shadow-brutal-sm",
                on ? "bg-lime text-ink shadow-brutal-sm" : "bg-secondary-background",
                err && !on && "border-tomato bg-danger-soft/40",
              )}
            >
              <button
                ref={(el) => (radios.current[i] = el)}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`${LETTERS[i]} is the right answer`}
                tabIndex={i === tabStop ? 0 : -1}
                data-no-vfx
                onClick={() => mark(i)}
                onKeyDown={(e) => onKey(e, i)}
                className={cn(
                  "relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-border font-display text-sm font-bold transition-colors duration-150",
                  on ? "bg-ink text-main" : "bg-surface text-foreground hover:bg-main hover:text-ink",
                )}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span
                    key={on ? "check" : "letter"}
                    initial={reduce ? { opacity: 0 } : { scale: 0.3, rotate: -30, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { scale: 0.3, opacity: 0 }}
                    transition={SPRING}
                    className="grid place-items-center"
                  >
                    {on ? <CheckIcon className="size-4" strokeWidth={3} /> : LETTERS[i]}
                  </motion.span>
                </AnimatePresence>
              </button>
              <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
                <label htmlFor={`${id}-o${i}`} className="sr-only">
                  Answer {LETTERS[i]}
                  {on ? " (right answer)" : ""}
                </label>
                <textarea
                  id={`${id}-o${i}`}
                  value={text}
                  rows={1}
                  maxLength={LIMITS.option + 40}
                  placeholder={`Answer ${LETTERS[i]}`}
                  aria-invalid={err ? true : undefined}
                  onChange={(e) => {
                    const next = [...options]
                    next[i] = e.target.value
                    onChange({ options: next })
                  }}
                  className={cn(
                    "min-h-7 w-full resize-none bg-transparent leading-snug font-semibold outline-none [field-sizing:content] focus-visible:outline-none",
                    on ? "text-ink placeholder:text-ink/50" : "placeholder:text-foreground/45",
                  )}
                />
                {(err || text.trim().length > LIMITS.option * 0.8) && (
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn("text-xs font-semibold", on ? "text-ink" : "text-danger")}>{err || ""}</span>
                    <Counter value={text} max={LIMITS.option} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <FieldError>{show && errors.correct}</FieldError>
      {errors.duplicate && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground/70">
          <AlertCircleIcon className="size-4 shrink-0" /> {errors.duplicate}
        </p>
      )}
    </div>
  )
}

/**
 * The open question. `direction` (+1 / -1) slides the next one in from the
 * side you moved towards; that is the editor's one moving moment.
 */
export function QuestionForm({
  question,
  index,
  total,
  direction,
  errors,
  showErrors,
  topics,
  onChange,
  onTouch,
  onPrev,
  onNext,
  onAdd,
  onDuplicate,
  onDelete,
  onMove,
  canAdd,
}) {
  const id = useId()
  const reduce = useReducedMotion()
  const [view, setView] = useState("edit")
  const show = showErrors || question.touched
  const promptRef = useRef(null)

  const slide = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, x: direction * 28, filter: "blur(4px)" },
        animate: { opacity: 1, x: 0, filter: "blur(0px)" },
        exit: { opacity: 0, x: direction * -20, filter: "blur(4px)", transition: { duration: 0.14 } },
      }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="@container/form flex min-w-0 flex-col rounded-2xl border-2 border-border bg-surface shadow-brutal-lg"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b-2 border-border px-4 py-3.5 sm:px-6">
        <h2 id={`${id}-title`} className="mr-auto flex items-baseline gap-2 text-xl font-semibold">
          Question {index + 1}
          <span className="text-sm font-bold text-foreground/55 tabular">of {total}</span>
        </h2>
        <Segmented
          size="sm"
          label="Editor view"
          value={view}
          onChange={setView}
          className="w-36 @min-[30rem]/form:w-44"
          options={[
            { value: "edit", label: "Edit" },
            { value: "preview", label: "Preview" },
          ]}
        />
        <div className="flex items-center gap-1 @min-[30rem]/form:gap-1.5">
          <IconAction label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
            <ChevronUpIcon className="size-4" />
          </IconAction>
          <IconAction label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
            <ChevronDownIcon className="size-4" />
          </IconAction>
          <IconAction label="Duplicate" disabled={!canAdd} onClick={onDuplicate}>
            <CopyIcon className="size-4" />
          </IconAction>
          <IconAction label={total === 1 ? "A quiz needs one question" : "Delete question"} danger disabled={total === 1} onClick={onDelete}>
            <Trash2Icon className="size-4" />
          </IconAction>
        </div>
      </header>

      <div className="relative min-w-0 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={`${question.key}-${view}`}
            {...slide}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="flex min-w-0 flex-col gap-6 p-4 sm:p-6"
            onAnimationComplete={() => view === "edit" && promptRef.current && !question.prompt && promptRef.current.focus({ preventScroll: true })}
          >
            {view === "preview" ? (
              <QuestionPreview question={question} index={index} total={total} />
            ) : (
              <>
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <label htmlFor={`${id}-prompt`} className="font-bold">
                      Question
                    </label>
                    <Counter value={question.prompt} max={LIMITS.prompt} always />
                  </div>
                  <textarea
                    ref={promptRef}
                    id={`${id}-prompt`}
                    value={question.prompt}
                    rows={2}
                    maxLength={LIMITS.prompt + 100}
                    placeholder="What do you want them to answer?"
                    aria-invalid={show && errors.prompt ? true : undefined}
                    aria-describedby={`${id}-prompt-err`}
                    onChange={(e) => onChange({ prompt: e.target.value })}
                    onBlur={onTouch}
                    className={cn(field, "min-h-24 text-lg leading-snug font-semibold")}
                  />
                  <FieldError id={`${id}-prompt-err`}>{show && errors.prompt}</FieldError>
                </div>

                <Answers question={question} errors={errors} show={show} onChange={onChange} />

                <div className="grid min-w-0 gap-6 @min-[44rem]/form:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                  <div className="flex min-w-0 flex-col gap-2">
                    <label htmlFor={`${id}-topic`} className="font-bold">
                      Topic
                    </label>
                    <input
                      id={`${id}-topic`}
                      value={question.topic}
                      list={`${id}-topics`}
                      maxLength={LIMITS.topic + 20}
                      placeholder="e.g. Photosynthesis"
                      autoComplete="off"
                      aria-invalid={show && errors.topic ? true : undefined}
                      aria-describedby={`${id}-topic-help`}
                      onChange={(e) => onChange({ topic: e.target.value })}
                      onBlur={onTouch}
                      className={cn(field, "h-11 py-0")}
                    />
                    <datalist id={`${id}-topics`}>
                      {topics.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                    {show && errors.topic ? (
                      <FieldError id={`${id}-topic-help`}>{errors.topic}</FieldError>
                    ) : (
                      <p id={`${id}-topic-help`} className="text-xs font-semibold text-foreground/60">
                        Weak topics are tracked by this name.
                      </p>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <label htmlFor={`${id}-why`} className="font-bold">
                        Explanation
                      </label>
                      <Counter value={question.explanation} max={LIMITS.explanation} />
                    </div>
                    <textarea
                      id={`${id}-why`}
                      value={question.explanation}
                      rows={3}
                      maxLength={LIMITS.explanation + 100}
                      placeholder="Why is that the right answer? Everyone sees this after the reveal."
                      aria-invalid={show && errors.explanation ? true : undefined}
                      aria-describedby={`${id}-why-err`}
                      onChange={(e) => onChange({ explanation: e.target.value })}
                      onBlur={onTouch}
                      className={cn(field, "min-h-24 leading-relaxed")}
                    />
                    <FieldError id={`${id}-why-err`}>{show && errors.explanation}</FieldError>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="mt-auto flex items-center gap-2 border-t-2 border-border px-4 py-3.5 sm:px-6">
        <Button variant="neutral" className="font-bold" disabled={index === 0} onClick={onPrev}>
          <ArrowLeftIcon /> <span className="hidden min-[420px]:inline">Previous</span>
        </Button>
        <span className="mx-auto text-sm font-bold text-foreground/55 tabular" aria-hidden="true">
          {index + 1} / {total}
        </span>
        {index === total - 1 ? (
          <Button className="font-semibold" disabled={!canAdd} onClick={onAdd}>
            <PlusIcon /> Add question
          </Button>
        ) : (
          <Button variant="neutral" className="font-bold" onClick={onNext}>
            <span className="hidden min-[420px]:inline">Next</span> <ArrowRightIcon />
          </Button>
        )}
      </footer>
    </section>
  )
}
