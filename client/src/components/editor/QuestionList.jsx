import { useEffect, useRef } from "react"
import { motion, Reorder, useDragControls, useReducedMotion } from "motion/react"

import { GripVerticalIcon, PlusIcon } from "@/components/icons"
import { SPRING } from "@/components/landing/motion-tokens"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"

import { LIMITS, preview } from "./draft"

function Row({ question, index, active, invalid, onSelect }) {
  const controls = useDragControls()
  const reduce = useReducedMotion()
  const ref = useRef(null)

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
  }, [active, reduce])

  return (
    <Reorder.Item
      ref={ref}
      value={question.key}
      dragListener={false}
      dragControls={controls}
      transition={SPRING}
      whileDrag={{ scale: 1.02, boxShadow: "4px 4px 0 0 var(--border)", zIndex: 2 }}
      className="relative list-none"
    >
      <div
        className={cn(
          "group flex min-w-0 items-stretch rounded-xl border-2 transition-[background-color,border-color] duration-150",
          active ? "border-border bg-main text-ink" : "border-transparent hover:border-border hover:bg-secondary-background",
        )}
      >
        <button
          type="button"
          aria-label={`Drag to reorder question ${index + 1}`}
          tabIndex={-1}
          data-no-vfx
          onPointerDown={(e) => {
            e.preventDefault()
            controls.start(e)
          }}
          className={cn(
            "grid w-6 shrink-0 cursor-grab touch-none place-items-center rounded-l-[10px] active:cursor-grabbing",
            active ? "text-ink/60" : "text-foreground/35 group-hover:text-foreground/70",
          )}
        >
          <GripVerticalIcon className="size-4" />
        </button>
        <button
          type="button"
          aria-current={active ? "true" : undefined}
          data-no-vfx
          onClick={onSelect}
          className="flex min-w-0 flex-1 items-start gap-2.5 py-2 pr-2.5 text-left outline-none focus-visible:outline-none"
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-lg border-2 border-border text-xs font-bold tabular",
              active ? "bg-ink text-main" : "bg-surface",
            )}
          >
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cn("line-clamp-2 text-sm leading-snug font-semibold", !question.prompt.trim() && "italic opacity-55")}>
              {preview(question.prompt, "Untitled question")}
            </span>
            <span className={cn("mt-0.5 block truncate text-xs font-bold", active ? "text-ink/65" : "text-foreground/55")}>
              {question.topic.trim() || "No topic"}
            </span>
          </span>
          {invalid && (
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-border bg-tomato" role="img" aria-label="Needs attention" />
          )}
        </button>
      </div>
    </Reorder.Item>
  )
}

/** Outline of every question. Drag the grip to reorder; Alt + arrows move between questions. */
export function QuestionList({ questions, activeKey, invalidKeys, onSelect, onReorder, onAdd }) {
  const full = questions.length >= LIMITS.maxQuestions
  return (
    <section aria-labelledby="outline-title" className="flex min-h-0 flex-col rounded-2xl border-2 border-border bg-surface shadow-shadow">
      <header className="flex items-center justify-between gap-2 border-b-2 border-border px-4 py-3">
        <h2 id="outline-title" className="font-semibold">
          Questions
        </h2>
        <span className={cn("rounded-full border-2 border-border px-2 text-xs leading-5 font-bold tabular", full ? "bg-main text-ink" : "bg-secondary-background")}>
          {questions.length} / {LIMITS.maxQuestions}
        </span>
      </header>
      <motion.div layoutScroll className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        <Reorder.Group as="ol" axis="y" values={questions.map((q) => q.key)} onReorder={onReorder} className="flex flex-col gap-1">
          {questions.map((q, i) => (
            <Row
              key={q.key}
              question={q}
              index={i}
              active={q.key === activeKey}
              invalid={invalidKeys.has(q.key)}
              onSelect={() => onSelect(q.key)}
            />
          ))}
        </Reorder.Group>
      </motion.div>
      <div className="flex flex-col gap-2.5 border-t-2 border-border p-3">
        <button
          type="button"
          disabled={full}
          onClick={onAdd}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border font-bold transition-[background-color,border-style] duration-150 hover:border-solid hover:bg-main hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-dashed disabled:hover:bg-transparent disabled:hover:text-inherit"
        >
          <PlusIcon className="size-4" /> {full ? "30 is the limit" : "Add question"}
        </button>
        <p className="flex items-center justify-center gap-1 text-xs font-semibold whitespace-nowrap text-foreground/55">
          <Kbd>Alt ↑↓</Kbd> switch
          <span aria-hidden="true" className="px-1">·</span>
          <Kbd>Ctrl S</Kbd> save
        </p>
      </div>
    </section>
  )
}

/** Phone and tablet version of the outline: a numbered strip that scrolls sideways. */
export function QuestionStrip({ questions, activeKey, invalidKeys, onSelect, onAdd }) {
  const reduce = useReducedMotion()
  const full = questions.length >= LIMITS.maxQuestions
  const refs = useRef(new Map())
  useEffect(() => {
    refs.current.get(activeKey)?.scrollIntoView({ inline: "center", block: "nearest", behavior: reduce ? "auto" : "smooth" })
  }, [activeKey, reduce])

  return (
    <nav aria-label="Questions" className="no-scrollbar -mx-3 overflow-x-auto px-3 py-1 sm:-mx-5 sm:px-5">
      <ol className="flex w-max items-center gap-2">
        {questions.map((q, i) => {
          const on = q.key === activeKey
          return (
            <li key={q.key}>
              <button
                ref={(el) => (el ? refs.current.set(q.key, el) : refs.current.delete(q.key))}
                type="button"
                aria-current={on ? "true" : undefined}
                aria-label={`Question ${i + 1}${invalidKeys.has(q.key) ? ", needs attention" : ""}`}
                data-no-vfx
                onClick={() => onSelect(q.key)}
                className={cn(
                  "relative grid size-11 place-items-center rounded-xl border-2 border-border font-bold tabular transition-[background-color,translate,box-shadow] duration-150",
                  on ? "-translate-y-0.5 bg-main text-ink shadow-brutal-sm" : "bg-surface",
                )}
              >
                {i + 1}
                {invalidKeys.has(q.key) && (
                  <span aria-hidden="true" className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-border bg-tomato" />
                )}
              </button>
            </li>
          )
        })}
        <li>
          <button
            type="button"
            aria-label="Add question"
            disabled={full}
            onClick={onAdd}
            className="grid size-11 place-items-center rounded-xl border-2 border-dashed border-border transition-colors hover:border-solid hover:bg-main hover:text-ink disabled:opacity-50"
          >
            <PlusIcon className="size-4" />
          </button>
        </li>
      </ol>
    </nav>
  )
}
