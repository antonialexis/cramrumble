/**
 * In-browser stand-in for the REST API while the server isn't running.
 * Mirrors /docs/SPEC.md §4.2 exactly: same paths, request bodies, response
 * shapes and error codes. Data lives in localStorage on this device only.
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

export async function mockRequest(method, path, { body, token } = {}) {
  await wait()
  const handler = routes[`${method} ${path}`]
  if (!handler) fail(404, "NOT_FOUND", `Mock route ${method} ${path} is not implemented.`)
  return handler({ body, token })
}
