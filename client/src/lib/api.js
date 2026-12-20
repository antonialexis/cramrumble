/**
 * REST client for the CramRumble API (/docs/SPEC.md §1, §4).
 *
 * - 2xx bodies are returned as-is (no envelope).
 * - 4xx/5xx bodies are `{ error: { code, message } }` and are thrown as ApiError,
 *   so callers branch on `error.code`, never on the message text.
 * - Mock mode (/src/mocks/mockApi.js) is used when VITE_USE_MOCKS=true, or in
 *   development when the API server can't be reached.
 */
export const API_ORIGIN = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/$/, "")
const FORCE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true"
const DEV_FALLBACK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS !== "false"

export class ApiError extends Error {
  constructor(code, message, status = 0) {
    super(message)
    this.name = "ApiError"
    this.code = code
    this.status = status
  }
}

let warned = false

async function callMock(method, path, { body, token }) {
  const { mockRequest } = await import("@/mocks/mockApi")
  return mockRequest(method, path, { body, token })
}

/**
 * @param {"GET"|"POST"|"PUT"|"DELETE"} method
 * @param {string} path Path after `/api`, e.g. `/auth/login`.
 */
export async function apiRequest(method, path, { body, token } = {}) {
  if (FORCE_MOCKS) return callMock(method, path, { body, token })

  // multipart uploads (SPEC §4.3 option A) let the browser set the boundary header
  const isForm = typeof FormData !== "undefined" && body instanceof FormData
  let res
  try {
    res = await fetch(`${API_ORIGIN}/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })
  } catch {
    if (DEV_FALLBACK) {
      if (!warned) {
        warned = true
        console.info(`[api] ${API_ORIGIN} is not reachable, using /src/mocks/mockApi.js instead.`)
      }
      return callMock(method, path, { body, token })
    }
    throw new ApiError("NETWORK_ERROR", "Can't reach the server.")
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(
      data?.error?.code ?? "INTERNAL_ERROR",
      data?.error?.message ?? `Request failed (${res.status}).`,
      res.status,
    )
  }
  return data
}

/* ---------- §4.2 Auth ---------- */

/** POST /api/auth/register → 201 { token, user } */
export const registerUser = ({ username, email, password }) =>
  apiRequest("POST", "/auth/register", { body: { username, email, password } })

/** POST /api/auth/login → 200 { token, user } */
export const loginUser = ({ email, password }) => apiRequest("POST", "/auth/login", { body: { email, password } })

/** GET /api/auth/me → 200 { user } */
export const fetchMe = (token) => apiRequest("GET", "/auth/me", { token })

/* ---------- §4.3 Notes ---------- */

/** GET /api/notes → 200 { notes } (no extractedText) */
export const listNotes = (token) => apiRequest("GET", "/notes", { token })

/**
 * POST /api/notes → 201 { note }
 * Pass `{ file, title? }` for an upload (multipart) or `{ title, text }` for pasted text.
 */
export function createNote(token, { file, title, text }) {
  if (file) {
    const form = new FormData()
    form.append("file", file)
    if (title) form.append("title", title)
    return apiRequest("POST", "/notes", { token, body: form })
  }
  return apiRequest("POST", "/notes", { token, body: { title, text } })
}

/** DELETE /api/notes/:id → 200 { deletedId } */
export const deleteNote = (token, id) => apiRequest("DELETE", `/notes/${encodeURIComponent(id)}`, { token })

/* ---------- §4.4 Quizzes ---------- */

/** GET /api/quizzes → 200 { quizzes } (questionCount, no questions) */
export const listQuizzes = (token) => apiRequest("GET", "/quizzes", { token })

/** POST /api/quizzes/generate → 201 { quiz } */
export const generateQuiz = (token, { noteId, title, questionCount = 10, difficulty = "mixed" }) =>
  apiRequest("POST", "/quizzes/generate", {
    token,
    body: { noteId, ...(title ? { title } : {}), questionCount, difficulty },
  })

/** GET /api/quizzes/:id → 200 { quiz } (full document, with correctIndex/explanation for the owner). 403, 404. */
export const fetchQuiz = (token, id) => apiRequest("GET", `/quizzes/${encodeURIComponent(id)}`, { token })

/** POST /api/quizzes → 201 { quiz } (manual create) */
export const createQuiz = (token, { title, description, noteId, difficulty, questions }) =>
  apiRequest("POST", "/quizzes", { token, body: { title, description, noteId, difficulty, questions } })

/** PUT /api/quizzes/:id → 200 { quiz }. `questions`, if sent, replaces the whole array. 400 VALIDATION_ERROR, 403, 404. */
export const updateQuiz = (token, id, changes) =>
  apiRequest("PUT", `/quizzes/${encodeURIComponent(id)}`, { token, body: changes })

/** POST /api/quizzes/:id/append-questions → 200 { quiz, addedCount } */
export const appendQuizQuestions = (token, id, { count = 5 } = {}) =>
  apiRequest("POST", `/quizzes/${encodeURIComponent(id)}/append-questions`, { token, body: { count } })

/** DELETE /api/quizzes/:id → 200 { deletedId } */
export const deleteQuiz = (token, id) => apiRequest("DELETE", `/quizzes/${encodeURIComponent(id)}`, { token })

/* ---------- §4.5 Results & weak topics ---------- */

/** GET /api/results?mode&page&limit → 200 { results, pagination } */
export function listResults(token, { mode, page = 1, limit = 20 } = {}) {
  const q = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (mode) q.set("mode", mode)
  return apiRequest("GET", `/results?${q}`, { token })
}

/** GET /api/results/:id → 200 { result } (full GameResult, every player). 403 FORBIDDEN, 404 NOT_FOUND. */
export const fetchResult = (token, id) => apiRequest("GET", `/results/${encodeURIComponent(id)}`, { token })

/** GET /api/results/weak-topics → 200 { threshold, weakTopics, allTopics } */
export const fetchWeakTopics = (token) => apiRequest("GET", "/results/weak-topics", { token })
