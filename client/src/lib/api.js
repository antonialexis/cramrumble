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
 * @param {"GET"|"POST"|"PATCH"|"DELETE"} method
 * @param {string} path Path after `/api`, e.g. `/auth/login`.
 */
export async function apiRequest(method, path, { body, token } = {}) {
  if (FORCE_MOCKS) return callMock(method, path, { body, token })

  let res
  try {
    res = await fetch(`${API_ORIGIN}/api${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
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
