/**
 * Quiz editor model. Limits are SPEC §2.3 (`quizzes` / `QuestionSubdoc`).
 * Each draft question carries a local `key` for React and drag order; it never
 * leaves the browser. Saved questions keep their server `_id`.
 */
export const LIMITS = { title: 120, description: 500, prompt: 500, option: 200, topic: 80, explanation: 600, minQuestions: 1, maxQuestions: 30 }

export const LETTERS = ["A", "B", "C", "D"]

let seq = 0
const newKey = () => `q${Date.now().toString(36)}${(seq++).toString(36)}`

export const blankQuestion = (topic = "") => ({
  key: newKey(),
  _id: null,
  prompt: "",
  options: ["", "", "", ""],
  correctIndex: null,
  topic,
  explanation: "",
})

export const copyQuestion = (q) => ({ ...q, key: newKey(), _id: null, options: [...q.options] })

export function toDraft(quiz) {
  return {
    title: quiz?.title ?? "",
    description: quiz?.description ?? "",
    difficulty: quiz?.difficulty ?? "mixed",
    questions: quiz?.questions?.length
      ? quiz.questions.map((q) => ({
          key: newKey(),
          _id: q._id ?? null,
          prompt: q.prompt ?? "",
          options: [0, 1, 2, 3].map((i) => q.options?.[i] ?? ""),
          correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : null,
          topic: q.topic ?? "",
          explanation: q.explanation ?? "",
        }))
      : [blankQuestion()],
  }
}

/** Request body for POST/PUT /api/quizzes (SPEC §4.4). Local keys are dropped. */
export function toPayload(draft) {
  return {
    title: draft.title.trim(),
    description: draft.description.trim(),
    difficulty: draft.difficulty,
    questions: draft.questions.map((q) => ({
      ...(q._id ? { _id: q._id } : {}),
      prompt: q.prompt.trim(),
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
      topic: q.topic.trim(),
      explanation: q.explanation.trim(),
    })),
  }
}

/** Stable fingerprint for "unsaved changes": what would be sent, nothing local. */
export const fingerprint = (draft) => JSON.stringify(toPayload(draft))

const tooLong = (v, max) => v.trim().length > max

/** Problems with one question, keyed by field. Empty object = ready to save. */
export function questionErrors(q) {
  const e = {}
  if (!q.prompt.trim()) e.prompt = "Write the question."
  else if (tooLong(q.prompt, LIMITS.prompt)) e.prompt = `Keep it under ${LIMITS.prompt} characters.`

  const options = q.options.map((o) => {
    if (!o.trim()) return "Fill in this answer."
    if (tooLong(o, LIMITS.option)) return `Under ${LIMITS.option} characters.`
    return null
  })
  if (options.some(Boolean)) e.options = options

  const seen = new Map()
  q.options.forEach((o, i) => {
    const k = o.trim().toLowerCase()
    if (k) seen.set(k, [...(seen.get(k) ?? []), i])
  })
  const dupes = [...seen.values()].find((ix) => ix.length > 1)
  if (dupes) e.duplicate = `${dupes.map((i) => LETTERS[i]).join(" and ")} say the same thing.`

  if (q.correctIndex === null) e.correct = "Pick the right answer."
  if (!q.topic.trim()) e.topic = "Add a topic so weak spots can be tracked."
  else if (tooLong(q.topic, LIMITS.topic)) e.topic = `Under ${LIMITS.topic} characters.`
  if (!q.explanation.trim()) e.explanation = "Explain the answer. Players see this after the reveal."
  else if (tooLong(q.explanation, LIMITS.explanation)) e.explanation = `Under ${LIMITS.explanation} characters.`
  return e
}

/** Duplicate answers are a warning, not a blocker: the server accepts them. */
export const isBlocking = (errors) => Object.keys(errors).some((k) => k !== "duplicate")

export function detailErrors(draft) {
  const e = {}
  if (!draft.title.trim()) e.title = "Give the quiz a title."
  else if (tooLong(draft.title, LIMITS.title)) e.title = `Titles are ${LIMITS.title} characters at most.`
  if (tooLong(draft.description, LIMITS.description)) e.description = `Under ${LIMITS.description} characters.`
  return e
}

export const preview = (text, fallback) => text.trim().replace(/\s+/g, " ") || fallback
