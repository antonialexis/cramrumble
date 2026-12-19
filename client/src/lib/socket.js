/**
 * Socket.io connection (SPEC §5.1): `io(SERVER_URL, { auth: { token } })`.
 * Mirrors lib/api.js: the in-browser mock (/src/mocks/mockSocket.js) is used
 * when VITE_USE_MOCKS=true, or in development when the server can't be reached,
 * so rooms and the REST mocks always agree on which quizzes exist.
 */
import { io } from "socket.io-client"

import { API_ORIGIN } from "./api"

const FORCE_MOCKS = import.meta.env.VITE_USE_MOCKS === "true"
const DEV_FALLBACK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS !== "false"
const CONNECT_TIMEOUT = 4000

async function mockSocket(token) {
  const { createMockSocket } = await import("@/mocks/mockSocket")
  return createMockSocket(token)
}

let serverDown = false

/** Resolves to a connected socket. Rejects with `{ code }` (UNAUTHORIZED, NETWORK_ERROR). */
export async function openSocket(token) {
  if (FORCE_MOCKS || (DEV_FALLBACK && serverDown)) return mockSocket(token)

  const socket = io(API_ORIGIN, {
    auth: token ? { token } : {},
    transports: ["websocket", "polling"],
    timeout: CONNECT_TIMEOUT,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000,
  })

  return new Promise((resolve, reject) => {
    const done = (fn) => {
      socket.off("connect", onConnect)
      socket.off("connect_error", onError)
      clearTimeout(timer)
      fn()
    }
    const onConnect = () => done(() => resolve(socket))
    const onError = (err) => {
      const code = err?.data?.code ?? err?.message
      if (code === "UNAUTHORIZED") return done(() => (socket.disconnect(), reject(Object.assign(new Error("Your session expired."), { code }))))
      // Not reachable: in development fall back to the mock, like the REST client.
      if (DEV_FALLBACK) {
        done(() => {
          socket.disconnect()
          serverDown = true
          console.info(`[socket] ${API_ORIGIN} is not reachable, using /src/mocks/mockSocket.js instead.`)
          resolve(mockSocket(token))
        })
      }
    }
    const timer = setTimeout(onError, CONNECT_TIMEOUT + 500, new Error("timeout"))
    socket.on("connect", onConnect)
    socket.on("connect_error", onError)
    if (!DEV_FALLBACK) {
      setTimeout(() => {
        if (socket.connected) return
        done(() => {
          socket.disconnect()
          reject(Object.assign(new Error("Can't reach the game server."), { code: "NETWORK_ERROR" }))
        })
      }, CONNECT_TIMEOUT + 500)
    }
  })
}

/** `emit` with the SPEC's ack contract, as a promise: resolves `data`, rejects `{ code, message }`. */
export function request(socket, event, payload, { timeout = 8000 } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Object.assign(new Error("The server didn't answer."), { code: "TIMEOUT" })), timeout)
    socket.emit(event, payload, (res) => {
      clearTimeout(timer)
      if (res?.ok) resolve(res.data)
      else reject(Object.assign(new Error(res?.error?.message ?? "Something went wrong."), { code: res?.error?.code ?? "INTERNAL_ERROR" }))
    })
  })
}
