/**
 * In-browser stand-in for the REST API while the server isn't running.
 * Mirrors /docs/SPEC.md §4.2–4.5 exactly: same paths, request bodies, response
 * shapes and error codes. Data lives in localStorage on this device only.
 * The seeded account also gets sample notes, quizzes and game results so the
 * dashboard has something to show; new accounts start empty.
 *
 * Seeded test account (mock only): demo@cramrumble.test / cramrumble-demo
 */
import { ApiError } from "@/lib/api"

const USERS_KEY = "cramrumble.mock.users"
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LATENCY = [380, 720]

const SEED = {
  _id: "64f000000000000000000001",
  username: "demo_crammer",
  email: "demo@cramrumble.test",
  password: "cramrumble-demo",
  createdAt: "2026-12-01T09:00:00.000Z",
}

async function hash(text) {
  const bytes = new TextEncoder().encode(`cramrumble-mock:${text}`)
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")
}

async function loadUsers() {
  let users = []
  try {
    users = JSON.parse(localStorage.getItem(USERS_KEY) ?? "[]")
  } catch {
    users = []
  }
  if (!users.some((u) => u.email === SEED.email)) {
    const { password, ...rest } = SEED
    users.push({ ...rest, passwordHash: await hash(password), updatedAt: SEED.createdAt })
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  }
  return users
}

const saveUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users))

const toPublic = ({ _id, username, email, createdAt }) => ({ _id, username, email, createdAt })

const objectId = () =>
  Math.floor(Date.now() / 1000).toString(16) +
  [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("")

// Not a real JWT: just enough for the client to round-trip through /auth/me.
const signToken = (user) =>
  `mock.${btoa(JSON.stringify({ id: user._id, username: user.username, exp: Date.now() + 7 * 864e5 }))}`

function readToken(token) {
  try {
    if (!token?.startsWith("mock.")) return null
    const payload = JSON.parse(atob(token.slice(5)))
    return payload.exp > Date.now() ? payload : null
  } catch {
    return null
  }
}

/** For the mock Socket.io server (mockSocket.js): the socket handshake's `auth.token` → `{ id, username }` or null. */
export function mockSocketUser(token) {
  const payload = readToken(token)
  return payload ? { id: payload.id, username: payload.username } : null
}

/** For the mock Socket.io server: a stored quiz with its questions (seeding first, like the REST routes). */
export async function mockQuizForRoom(id) {
  await seedOnce()
  return readStore("quizzes").find((z) => z._id === id) ?? null
}

/** For the mock Socket.io server: persist a finished game (SPEC §2.4 game_results) and return its id. */
export function mockSaveResult(doc) {
  const _id = objectId()
  writeStore("results", [...readStore("results"), { _id, ...doc, createdAt: new Date().toISOString() }])
  return _id
}

const wait = () => new Promise((r) => setTimeout(r, LATENCY[0] + Math.random() * (LATENCY[1] - LATENCY[0])))

const fail = (status, code, message) => {
  throw new ApiError(code, message, status)
}

const routes = {
  async "POST /auth/register"({ body = {} }) {
    const { username, email, password } = body
    if (typeof username !== "string" || username.trim().length < 3 || username.trim().length > 24)
      fail(400, "VALIDATION_ERROR", "Username must be between 3 and 24 characters.")
    if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim().toLowerCase()))
      fail(400, "VALIDATION_ERROR", "A valid email address is required.")
    if (typeof password !== "string" || password.length < 8)
      fail(400, "VALIDATION_ERROR", "Password must be at least 8 characters long.")

    const users = await loadUsers()
    const normalizedEmail = email.trim().toLowerCase()
    const normalizedUsername = username.trim()
    if (users.some((u) => u.email === normalizedEmail)) fail(409, "EMAIL_TAKEN", "Email is already registered.")
    if (users.some((u) => u.username === normalizedUsername))
      fail(409, "USERNAME_TAKEN", "Username is already taken.")

    const now = new Date().toISOString()
    const user = {
      _id: objectId(),
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash: await hash(password),
      createdAt: now,
      updatedAt: now,
    }
    saveUsers([...users, user])
    return { token: signToken(user), user: toPublic(user) }
  },

  async "POST /auth/login"({ body = {} }) {
    const { email, password } = body
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password)
      fail(400, "VALIDATION_ERROR", "Email and password are required.")
    const users = await loadUsers()
    const user = users.find((u) => u.email === email.trim().toLowerCase())
    if (!user || user.passwordHash !== (await hash(password)))
      fail(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    return { token: signToken(user), user: toPublic(user) }
  },

  async "GET /auth/me"({ token }) {
    const payload = readToken(token)
    const user = payload && (await loadUsers()).find((u) => u._id === payload.id)
    if (!user) fail(401, "UNAUTHORIZED", "Authentication required.")
    return { user: toPublic(user) }
  },
}

/* ---------- §4.3–4.5 Notes, quizzes, results (per-user, localStorage) ---------- */

const STORE_KEYS = { notes: "cramrumble.mock.notes", quizzes: "cramrumble.mock.quizzes", results: "cramrumble.mock.results" }
const SEEDED_KEY = "cramrumble.mock.seeded.v2"

function readStore(kind) {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEYS[kind]) ?? "[]")
  } catch {
    return []
  }
}
const writeStore = (kind, rows) => localStorage.setItem(STORE_KEYS[kind], JSON.stringify(rows))

async function seedOnce() {
  if (localStorage.getItem(SEEDED_KEY)) return
  const { SEED_NOTES, SEED_QUIZZES, SEED_RESULTS } = await import("./mockSeed")
  const merge = (kind, seed) => {
    const ids = new Set(seed.map((r) => r._id))
    writeStore(kind, [...readStore(kind).filter((r) => !ids.has(r._id)), ...seed])
  }
  merge("notes", SEED_NOTES)
  merge("quizzes", SEED_QUIZZES)
  merge("results", SEED_RESULTS)
  localStorage.setItem(SEEDED_KEY, "1")
}

async function requireUser(token) {
  const payload = readToken(token)
  const user = payload && (await loadUsers()).find((u) => u._id === payload.id)
  if (!user) fail(401, "UNAUTHORIZED", "Authentication required.")
  await seedOnce()
  return user
}

const byNewest = (key) => (a, b) => Date.parse(b[key]) - Date.parse(a[key])
const countWords = (text) => text.trim().split(/\s+/).filter(Boolean).length
const DIFFICULTIES = ["easy", "medium", "hard", "mixed"]
const MODES = ["cram", "party", "team_battle"]

function owned(kind, id, user) {
  const row = readStore(kind).find((r) => r._id === id)
  if (!row) fail(404, "NOT_FOUND", "Not found.")
  if (row.userId !== user._id) fail(403, "FORBIDDEN", "You don't have access to this.")
  return row
}

/** Quiz fields per SPEC §2.3. Questions keep their _id; new ones get one. */
function validQuizFields(body, { partial }) {
  const bad = (message) => fail(400, "VALIDATION_ERROR", message)
  const str = (v) => (typeof v === "string" ? v.trim() : null)
  const out = {}
  if (!partial || body.title !== undefined) {
    const title = str(body.title)
    if (!title) bad("Give the quiz a title.")
    if (title.length > 120) bad("Titles are 120 characters at most.")
    out.title = title
  }
  if (body.description !== undefined) {
    const d = str(body.description) ?? ""
    if (d.length > 500) bad("Descriptions are 500 characters at most.")
    out.description = d
  }
  if (body.difficulty !== undefined) {
    if (!DIFFICULTIES.includes(body.difficulty)) bad("Unknown difficulty.")
    out.difficulty = body.difficulty
  }
  if (!partial || body.questions !== undefined) {
    const qs = body.questions
    if (!Array.isArray(qs) || qs.length < 1 || qs.length > 30) bad("A quiz needs between 1 and 30 questions.")
    out.questions = qs.map((q, i) => {
      const n = `Question ${i + 1}`
      const prompt = str(q?.prompt), topic = str(q?.topic), explanation = str(q?.explanation)
      if (!prompt || prompt.length > 500) bad(`${n}: the question needs 1–500 characters.`)
      if (!Array.isArray(q.options) || q.options.length !== 4) bad(`${n}: needs exactly 4 answers.`)
      const options = q.options.map((o) => str(o))
      if (options.some((o) => !o || o.length > 200)) bad(`${n}: every answer needs 1–200 characters.`)
      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) bad(`${n}: mark the right answer.`)
      if (!topic || topic.length > 80) bad(`${n}: the topic needs 1–80 characters.`)
      if (!explanation || explanation.length > 600) bad(`${n}: the explanation needs 1–600 characters.`)
      return { _id: typeof q._id === "string" && q._id ? q._id : objectId(), prompt, options, correctIndex: q.correctIndex, topic, explanation }
    })
  }
  return out
}

const MIME_SOURCE = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
}
const IMAGE_MIME = ["image/png", "image/jpeg", "image/webp"]

/** Mock stand-in for the server's extractText service (SPEC §4.3). */
async function mockExtract(file) {
  if (file.size > 10 * 1024 * 1024) fail(413, "FILE_TOO_LARGE", "Files must be 10 MB or smaller.")
  if (IMAGE_MIME.includes(file.type)) fail(501, "OCR_NOT_IMPLEMENTED", "Image notes need OCR, which isn't enabled yet.")
  const sourceType = MIME_SOURCE[file.type]
  if (!sourceType) fail(400, "UNSUPPORTED_FILE_TYPE", "Upload a PDF, DOCX or TXT file.")
  // The browser can't parse PDF/DOCX here, so the mock keeps only the readable text runs.
  const raw = sourceType === "txt" ? await file.text() : (await file.text()).replace(/[^\p{L}\p{N}\s.,;:'"()!?-]+/gu, " ")
  return { extractedText: raw.replace(/\s+/g, " ").trim(), sourceType, originalFileName: file.name }
}

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) >= 4)
}

/** Builds SPEC-shaped questions from note sentences, standing in for Gemini. */
function mockQuestions(note, count) {
  const sentences = splitSentences(note.extractedText)
  const pool = sentences.length ? sentences : [note.extractedText]
  const vocab = [...new Set(note.extractedText.match(/\b[A-Za-z][A-Za-z-]{4,}\b/g) ?? [])]
  const topic = note.title.split(/[·:—-]/)[0].trim().slice(0, 80) || "General"
  return Array.from({ length: count }, (_, i) => {
    const sentence = pool[i % pool.length]
    const candidates = sentence.match(/\b[A-Za-z][A-Za-z-]{4,}\b/g) ?? ["answer"]
    const answer = candidates[(i * 7) % candidates.length]
    const distractors = vocab.filter((w) => w.toLowerCase() !== answer.toLowerCase())
    const picks = []
    for (let k = 0; picks.length < 3; k++) {
      const w = distractors[(i * 5 + k * 3) % Math.max(1, distractors.length)] ?? `Option ${k + 2}`
      if (!picks.includes(w) || k > 12) picks.push(k > 12 ? `${w} ${k}` : w)
    }
    const correctIndex = (i * 3) % 4
    const options = [...picks]
    options.splice(correctIndex, 0, answer)
    return {
      _id: objectId(),
      prompt: `Fill the gap: ${sentence.replace(answer, "_____")}`.slice(0, 500),
      options: options.map((o) => o.slice(0, 200)),
      correctIndex,
      topic,
      explanation: `From your notes: "${sentence}"`.slice(0, 600),
    }
  })
}

const quizSummary = ({ questions, userId: _u, ...rest }) => ({ ...rest, questionCount: questions.length })

const dataRoutes = [
  ["GET", /^\/notes$/, async ({ token }) => {
    const user = await requireUser(token)
    const notes = readStore("notes")
      .filter((n) => n.userId === user._id)
      .sort(byNewest("createdAt"))
      .map(({ extractedText: _t, userId: _u, ...n }) => n)
    return { notes }
  }],

  ["POST", /^\/notes$/, async ({ token, body }) => {
    const user = await requireUser(token)
    let extracted
    let title
    if (typeof FormData !== "undefined" && body instanceof FormData) {
      const file = body.get("file")
      if (!(file instanceof File)) fail(400, "VALIDATION_ERROR", "Attach a file or paste some text.")
      extracted = await mockExtract(file)
      title = String(body.get("title") ?? "").trim() || file.name.replace(/\.[^.]+$/, "")
    } else {
      const text = typeof body?.text === "string" ? body.text.trim() : ""
      title = typeof body?.title === "string" ? body.title.trim() : ""
      if (!title) fail(400, "VALIDATION_ERROR", "Give your note a title.")
      extracted = { extractedText: text, sourceType: "text", originalFileName: null }
    }
    const wordCount = extracted.extractedText ? countWords(extracted.extractedText) : 0
    if (wordCount === 0) fail(400, "EMPTY_NOTE", "That note doesn't have any text in it.")
    if (wordCount > 5000) fail(400, "WORD_LIMIT_EXCEEDED", "Notes can be up to 5,000 words.")
    const now = new Date().toISOString()
    const note = { _id: objectId(), userId: user._id, title: title.slice(0, 120), ...extracted, wordCount, createdAt: now, updatedAt: now }
    writeStore("notes", [note, ...readStore("notes")])
    return { note }
  }],

  ["DELETE", /^\/notes\/([^/]+)$/, async ({ token, params: [id] }) => {
    const user = await requireUser(token)
    owned("notes", id, user)
    writeStore("notes", readStore("notes").filter((n) => n._id !== id))
    return { deletedId: id }
  }],

  ["GET", /^\/quizzes$/, async ({ token }) => {
    const user = await requireUser(token)
    const quizzes = readStore("quizzes")
      .filter((z) => z.userId === user._id)
      .sort(byNewest("createdAt"))
      .map(quizSummary)
    return { quizzes }
  }],

  ["POST", /^\/quizzes\/generate$/, async ({ token, body = {} }) => {
    const user = await requireUser(token)
    const { noteId, title, questionCount = 10, difficulty = "mixed" } = body
    if (typeof noteId !== "string" || !noteId) fail(400, "VALIDATION_ERROR", "Pick a note to generate from.")
    if (!Number.isInteger(questionCount) || questionCount < 5 || questionCount > 30)
      fail(400, "VALIDATION_ERROR", "Question count must be between 5 and 30.")
    if (!DIFFICULTIES.includes(difficulty)) fail(400, "VALIDATION_ERROR", "Unknown difficulty.")
    const note = owned("notes", noteId, user)
    await new Promise((r) => setTimeout(r, 900)) // Gemini takes a moment
    const now = new Date().toISOString()
    const quiz = {
      _id: objectId(),
      userId: user._id,
      noteId,
      title: (typeof title === "string" && title.trim() ? title.trim() : `${note.title} quiz`).slice(0, 120),
      description: `Generated from "${note.title}".`.slice(0, 500),
      difficulty,
      questions: mockQuestions(note, questionCount),
      createdAt: now,
      updatedAt: now,
    }
    writeStore("quizzes", [quiz, ...readStore("quizzes")])
    return { quiz }
  }],

  ["GET", /^\/quizzes\/([^/]+)$/, async ({ token, params: [id] }) => {
    const user = await requireUser(token)
    return { quiz: owned("quizzes", id, user) }
  }],

  ["POST", /^\/quizzes$/, async ({ token, body = {} }) => {
    const user = await requireUser(token)
    const fields = validQuizFields(body, { partial: false })
    const now = new Date().toISOString()
    const quiz = {
      _id: objectId(),
      userId: user._id,
      noteId: typeof body.noteId === "string" ? body.noteId : null,
      description: "",
      difficulty: "mixed",
      ...fields,
      createdAt: now,
      updatedAt: now,
    }
    writeStore("quizzes", [quiz, ...readStore("quizzes")])
    return { quiz }
  }],

  ["PUT", /^\/quizzes\/([^/]+)$/, async ({ token, params: [id], body = {} }) => {
    const user = await requireUser(token)
    const current = owned("quizzes", id, user)
    const quiz = { ...current, ...validQuizFields(body, { partial: true }), updatedAt: new Date().toISOString() }
    writeStore("quizzes", readStore("quizzes").map((z) => (z._id === id ? quiz : z)))
    return { quiz }
  }],

  ["DELETE", /^\/quizzes\/([^/]+)$/, async ({ token, params: [id] }) => {
    const user = await requireUser(token)
    owned("quizzes", id, user)
    writeStore("quizzes", readStore("quizzes").filter((z) => z._id !== id))
    return { deletedId: id }
  }],

  ["GET", /^\/results\/weak-topics$/, async ({ token }) => {
    const user = await requireUser(token)
    const totals = new Map()
    for (const r of readStore("results")) {
      const me = r.players.find((p) => p.userId === user._id)
      for (const s of me?.topicStats ?? []) {
        const t = totals.get(s.topic) ?? { topic: s.topic, correct: 0, total: 0 }
        t.correct += s.correct
        t.total += s.total
        totals.set(s.topic, t)
      }
    }
    const allTopics = [...totals.values()]
      .filter((t) => t.total > 0)
      .map((t) => ({ ...t, accuracy: Math.round((t.correct / t.total) * 1000) / 10 }))
      .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total)
    return { threshold: 70, weakTopics: allTopics.filter((t) => t.accuracy < 70), allTopics }
  }],

  // §4.5 GET /api/results/:id — host or any player in the match may read it.
  ["GET", /^\/results\/([^/]+)$/, async ({ token, params: [id] }) => {
    const user = await requireUser(token)
    const result = readStore("results").find((r) => r._id === id)
    if (!result) fail(404, "NOT_FOUND", "Result not found.")
    if (result.hostUserId !== user._id && !result.players.some((p) => p.userId === user._id))
      fail(403, "FORBIDDEN", "You weren't in this match.")
    return { result }
  }],

  ["GET", /^\/results$/, async ({ token, query }) => {
    const user = await requireUser(token)
    const mode = query.get("mode")
    if (mode && !MODES.includes(mode)) fail(400, "VALIDATION_ERROR", "Unknown mode.")
    const page = Math.max(1, Number.parseInt(query.get("page") ?? "1", 10) || 1)
    const limit = Math.min(50, Math.max(1, Number.parseInt(query.get("limit") ?? "20", 10) || 20))
    const mine = readStore("results")
      .filter((r) => r.players.some((p) => p.userId === user._id) && (!mode || r.mode === mode))
      .sort(byNewest("endedAt"))
    const results = mine.slice((page - 1) * limit, page * limit).map((r) => {
      const me = r.players.find((p) => p.userId === user._id)
      return {
        _id: r._id,
        roomCode: r.roomCode,
        quizId: r.quizId,
        quizTitle: r.quizTitle,
        mode: r.mode,
        endedAt: r.endedAt,
        playerCount: r.players.length,
        mySummary: { score: me.score, rank: me.rank, accuracy: me.accuracy, weakTopics: me.weakTopics },
      }
    })
    return { results, pagination: { page, limit, total: mine.length } }
  }],
]

export async function mockRequest(method, path, { body, token } = {}) {
  await wait()
  const url = new URL(path, "http://mock.local")
  const handler = routes[`${method} ${url.pathname}`]
  if (handler) return handler({ body, token })
  for (const [m, pattern, fn] of dataRoutes) {
    const match = m === method && url.pathname.match(pattern)
    if (match) return fn({ body, token, query: url.searchParams, params: match.slice(1).map(decodeURIComponent) })
  }
  fail(404, "NOT_FOUND", `Mock route ${method} ${url.pathname} is not implemented.`)
}
