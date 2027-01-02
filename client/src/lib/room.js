/**
 * Live room state for the lobby and the game (SPEC §3 ClientRoomSnapshot, §5 events).
 * One socket per tab, kept across page changes. Screens read it with
 * `useRoom()` and call the actions below; every action resolves with the ack
 * data or rejects with `{ code }` so callers branch on the code.
 */
import { useSyncExternalStore } from "react"

import { openSocket, request } from "./socket"

const PLAYER_KEY = "cramrumble_player_id" // SPEC §3: one UUID per tab, in sessionStorage
const SESSION_KEY = "cramrumble.room"
const TOKEN_KEY = "cramrumble.roomToken"
let memoryReconnectSession = null

export function getPlayerId() {
  try {
    let id = sessionStorage.getItem(PLAYER_KEY)
    if (!id) {
      id = crypto.randomUUID()
      sessionStorage.setItem(PLAYER_KEY, id)
    }
    return id
  } catch {
    return (getPlayerId.fallback ??= crypto.randomUUID())
  }
}

/** The room this tab was last in, so a reload can `reconnect-room` within the grace period. */
export function savedRoomCode() {
  try {
    return sessionStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}
function saveRoomCode(code) {
  try {
    if (code) sessionStorage.setItem(SESSION_KEY, code)
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* storage blocked: reload just asks to join again */
  }
}

function savedReconnectToken(roomCode) {
  const normalized = typeof roomCode === "string" ? roomCode.trim().toUpperCase() : ""
  if (!normalized) return null
  if (memoryReconnectSession?.roomCode === normalized) return memoryReconnectSession.token
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.roomCode === normalized && typeof parsed.token === "string") {
      memoryReconnectSession = parsed
      return parsed.token
    }
  } catch {
    /* storage blocked or corrupt */
  }
  return null
}

function saveReconnectToken(roomCode, token) {
  const normalized = typeof roomCode === "string" ? roomCode.trim().toUpperCase() : ""
  if (normalized && typeof token === "string" && token) {
    memoryReconnectSession = { roomCode: normalized, token }
    try {
      sessionStorage.setItem(TOKEN_KEY, JSON.stringify(memoryReconnectSession))
    } catch {
      /* storage blocked: in-memory fallback remains active for this tab */
    }
    return
  }
  memoryReconnectSession = null
  try {
    sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * The game as this tab sees it:
 * - question: the live question (question-started, plus this player's power-up effects)
 * - myAnswer: canonical index this player locked in (null = not yet, -1 = answered before a reload)
 * - answered: who the round is still waiting on (player-answered)
 * - reveal: QuestionRevealPayload while the answer is shown
 * - final: game-finished payload
 * - moment: the latest thing worth a callout (power-up earned / used on you / turn handed over)
 */
const noGame = { question: null, myAnswer: null, answered: { count: 0, expected: 0 }, reveal: null, final: null, moment: null }

const initial = { room: null, connection: "idle", feed: [], notice: null, game: noGame }
let state = initial
const listeners = new Set()
let socket = null
let socketToken
let feedSeq = 0

function set(patch) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) }
  listeners.forEach((fn) => fn())
}

const nameOf = (id, room = state.room) => room?.players.find((p) => p.playerId === id)?.displayName ?? "Someone"

const POWER_LINE = {
  fifty_fifty: (a) => `${a} cut two answers`,
  double_points: (a) => `${a} is playing for double`,
  scramble_options: (a, t) => `${a} scrambled ${t}'s answers`,
  steal_points: (a, t, n) => `${a} stole ${n ?? 0} points from ${t}`,
}

/** Short history of lobby events for the activity line ("Mara joined"). */
function log(kind, text, playerId) {
  set((s) => ({ feed: [...s.feed.slice(-5), { id: ++feedSeq, kind, text, playerId, at: Date.now() }] }))
}

function patchPlayers(fn) {
  set((s) => (s.room ? { room: { ...s.room, players: fn(s.room.players) } } : {}))
}

let momentSeq = 0
const moment = (m) => ({ ...m, id: ++momentSeq, at: Date.now() })

/** Fill the game slice from a snapshot, so a reload mid-game lands on the right screen. */
function syncGame(room, game) {
  const me = room.players.find((p) => p.playerId === getPlayerId())
  const cq = room.currentQuestion
  let next = game
  if (room.phase === "lobby") return noGame
  if (cq) {
    const same = game.question?.questionId === cq.questionId
    next = {
      ...next,
      question: { ...(same ? game.question : {}), ...cq, activeTurnPlayerIds: room.activeTurnPlayerIds },
      myAnswer: same ? game.myAnswer : me?.hasAnswered ? -1 : null,
      reveal: null,
    }
    if (next.myAnswer == null && me?.hasAnswered) next.myAnswer = -1
  }
  if (room.lastReveal && game.reveal?.questionId !== room.lastReveal.questionId) next = { ...next, reveal: room.lastReveal }
  return next
}

const patchGame = (fn) => set((s) => ({ game: { ...s.game, ...fn(s.game, s.room) } }))

const handlers = {
  "room-state": (room) => set((s) => ({ room, game: syncGame(room, s.game) })),
  "player-joined": ({ player }) => {
    patchPlayers((ps) => [...ps.filter((p) => p.playerId !== player.playerId), player])
    log("join", `${player.displayName} joined`, player.playerId)
  },
  "player-left": ({ playerId, temporary }) => {
    const name = nameOf(playerId)
    if (temporary) patchPlayers((ps) => ps.map((p) => (p.playerId === playerId ? { ...p, connected: false } : p)))
    else
      set((s) =>
        s.room
          ? {
              room: {
                ...s.room,
                players: s.room.phase === "lobby" ? s.room.players.filter((p) => p.playerId !== playerId) : s.room.players,
                teams: s.room.teams
                  ? Object.fromEntries(Object.entries(s.room.teams).map(([k, t]) => [k, { ...t, memberOrder: t.memberOrder.filter((id) => id !== playerId) }]))
                  : null,
              },
            }
          : {},
      )
    log(temporary ? "drop" : "leave", temporary ? `${name} lost connection` : `${name} left`, playerId)
  },
  "player-reconnected": ({ playerId }) => {
    patchPlayers((ps) => ps.map((p) => (p.playerId === playerId ? { ...p, connected: true } : p)))
    log("back", `${nameOf(playerId)} is back`, playerId)
  },
  "host-changed": ({ newHostPlayerId }) => {
    set((s) =>
      s.room
        ? {
            room: {
              ...s.room,
              hostPlayerId: newHostPlayerId,
              players: s.room.players.map((p) => ({ ...p, isHost: p.playerId === newHostPlayerId })),
            },
          }
        : {},
    )
    const mine = newHostPlayerId === getPlayerId()
    log("host", mine ? "You're the host now" : `${nameOf(newHostPlayerId)} is the host now`, newHostPlayerId)
    if (mine) set({ notice: { kind: "host", at: Date.now() } })
  },
  "question-started": (q) =>
    set((s) => ({
      room: s.room
        ? {
            ...s.room,
            phase: "question",
            currentQuestionIndex: q.index,
            questionEndsAt: q.endsAt,
            activeTurnPlayerIds: q.activeTurnPlayerIds ?? s.room.activeTurnPlayerIds,
            players: s.room.players.map((p) => ({ ...p, hasAnswered: false })),
          }
        : s.room,
      game: {
        ...s.game,
        question: { ...q, eliminatedIndices: [], doublePointsActive: false },
        myAnswer: null,
        answered: { count: 0, expected: 0 },
        reveal: null,
        final: null,
      },
    })),
  "player-answered": ({ playerId, answeredCount, expectedCount }) => {
    patchPlayers((ps) => ps.map((p) => (p.playerId === playerId ? { ...p, hasAnswered: true } : p)))
    patchGame(() => ({ answered: { count: answeredCount, expected: expectedCount } }))
  },
  "question-revealed": (reveal) =>
    set((s) => {
      const byId = new Map(reveal.playerResults.map((r) => [r.playerId, r]))
      return {
        room: s.room
          ? {
              ...s.room,
              phase: "reveal",
              players: s.room.players.map((p) => {
                const r = byId.get(p.playerId)
                return r ? { ...p, score: r.totalScore, streak: r.streak, lastRoundPoints: r.pointsAwarded, hasAnswered: false } : p
              }),
              teams:
                s.room.teams && reveal.teamScores
                  ? { red: { ...s.room.teams.red, score: reveal.teamScores.red }, blue: { ...s.room.teams.blue, score: reveal.teamScores.blue } }
                  : s.room.teams,
            }
          : s.room,
        game: { ...s.game, reveal },
      }
    }),
  "game-finished": (final) =>
    set((s) => ({
      room: s.room ? { ...s.room, phase: "finished", resultId: final.resultId, questionEndsAt: null } : s.room,
      game: { ...s.game, final, question: null },
    })),
  "powerup-earned": ({ powerUp, inventory }) => {
    patchPlayers((ps) => ps.map((p) => (p.playerId === getPlayerId() ? { ...p, powerUps: inventory } : p)))
    patchGame(() => ({ moment: moment({ kind: "earned", powerUp }) }))
  },
  "powerup-activated": ({ actorPlayerId, powerUp, targetPlayerId, pointsStolen, updatedScores }) => {
    if (updatedScores) patchPlayers((ps) => ps.map((p) => (p.playerId in updatedScores ? { ...p, score: updatedScores[p.playerId] } : p)))
    const me = getPlayerId()
    const actor = nameOf(actorPlayerId)
    const target = targetPlayerId ? nameOf(targetPlayerId) : null
    log("power", POWER_LINE[powerUp]?.(actor, target, pointsStolen) ?? `${actor} used a power-up`, actorPlayerId)
    if (targetPlayerId === me && powerUp === "steal_points") patchGame(() => ({ moment: moment({ kind: "robbed", by: actor, points: pointsStolen }) }))
  },
  "powerup-effect": (effect) => {
    patchGame((g) => {
      if (!g.question) return {}
      if (effect.powerUp === "fifty_fifty") return { question: { ...g.question, eliminatedIndices: effect.eliminatedIndices } }
      if (effect.powerUp === "scramble_options")
        return { question: { ...g.question, optionOrder: effect.optionOrder }, moment: moment({ kind: "scrambled", by: nameOf(effect.fromPlayerId) }) }
      return {}
    })
  },
  "relay-turn-updated": ({ teamId, activePlayerId, activeTurnPlayerIds }) => {
    const me = getPlayerId()
    set((s) => ({
      room: s.room ? { ...s.room, activeTurnPlayerIds } : s.room,
      game: s.game.question
        ? {
            ...s.game,
            question: { ...s.game.question, activeTurnPlayerIds, canAnswer: Object.values(activeTurnPlayerIds).includes(me) },
            moment: activePlayerId === me ? moment({ kind: "your-turn", teamId }) : s.game.moment,
          }
        : s.game,
    }))
  },
  "room-error": (error) => set({ notice: { kind: "error", error, at: Date.now() } }),
}

function attach(s) {
  for (const [event, fn] of Object.entries(handlers)) s.on(event, fn)
  s.on("disconnect", (reason) => {
    if (reason === "io client disconnect") return
    set({ connection: "reconnecting" })
  })
  // socket.io reconnects by itself; then we re-enter the room (SPEC §5.2 reconnect-room).
  s.on("connect", () => {
    if (state.connection !== "reconnecting" || !state.room) return
    const code = state.room.roomCode
    request(s, "reconnect-room", {
      roomCode: code,
      playerId: getPlayerId(),
      reconnectToken: savedReconnectToken(code),
    })
      .then(({ room, reconnectToken }) => {
        if (reconnectToken) saveReconnectToken(room.roomCode, reconnectToken)
        set({ room, connection: "online" })
      })
      .catch((err) => set({ connection: "online", room: null, notice: { kind: "error", error: err, at: Date.now() } }))
  })
}

async function ensureSocket(token) {
  if (socket && socketToken === (token ?? null)) return socket
  socket?.disconnect()
  socket = null
  set({ connection: "connecting" })
  try {
    const s = await openSocket(token)
    socket = s
    socketToken = token ?? null
    attach(s)
    set({ connection: "online" })
    return s
  } catch (err) {
    set({ connection: "offline" })
    throw err
  }
}

function enter(room, reconnectToken) {
  saveRoomCode(room.roomCode)
  if (reconnectToken) saveReconnectToken(room.roomCode, reconnectToken)
  set({ room, feed: [], notice: null, game: syncGame(room, noGame) })
  return room
}

/* ---------- actions (SPEC §5.2) ---------- */

export async function createRoom({ token, quizId, mode, timeLimitSec, displayName }) {
  const s = await ensureSocket(token)
  const data = await request(s, "create-room", {
    quizId,
    playerId: getPlayerId(),
    displayName,
    mode,
    ...(timeLimitSec != null ? { timeLimitSec } : {}),
  })
  enter(data.room, data.reconnectToken)
  return data.roomCode
}

export async function joinRoom({ token, roomCode, displayName }) {
  const s = await ensureSocket(token)
  const reconnectToken = savedReconnectToken(roomCode)
  const data = await request(s, "join-room", {
    roomCode,
    playerId: getPlayerId(),
    displayName,
    ...(reconnectToken ? { reconnectToken } : {}),
  })
  return enter(data.room, data.reconnectToken)
}

export async function reconnectRoom({ token, roomCode }) {
  const s = await ensureSocket(token)
  const data = await request(s, "reconnect-room", {
    roomCode,
    playerId: getPlayerId(),
    reconnectToken: savedReconnectToken(roomCode),
  })
  return enter(data.room, data.reconnectToken)
}

export async function leaveRoom() {
  const code = state.room?.roomCode
  saveRoomCode(null)
  saveReconnectToken(null, null)
  if (socket && code) await request(socket, "leave-room", { roomCode: code }, { timeout: 3000 }).catch(() => {})
  socket?.disconnect()
  socket = null
  socketToken = undefined
  set({ ...initial })
}

const roomCall = (event, extra) => {
  if (!socket || !state.room) return Promise.reject(Object.assign(new Error("You're not in a room."), { code: "ROOM_NOT_FOUND" }))
  return request(socket, event, { roomCode: state.room.roomCode, ...extra })
}

export const updateRoomSettings = (changes) => roomCall("update-room-settings", changes)
export const switchTeam = (teamId) => roomCall("switch-team", { teamId })
export const startGame = () => roomCall("start-game")

/** Locks in an answer (SPEC §5.3). `selectedIndex` is always the canonical option index. */
export async function submitAnswer(selectedIndex) {
  const q = state.game.question
  if (!q || state.game.myAnswer != null) return
  patchGame(() => ({ myAnswer: selectedIndex }))
  try {
    await roomCall("submit-answer", { questionId: q.questionId, selectedIndex })
  } catch (err) {
    if (err?.code !== "ALREADY_ANSWERED") patchGame((g) => (g.question?.questionId === q.questionId ? { myAnswer: null } : {}))
    throw err
  }
}

/** Host: reveal early in Cram, or move on from a reveal (SPEC §5.3 next-question). */
export const nextQuestion = (action = "advance") => roomCall("next-question", { action })

export const activatePowerUp = (powerUp, targetPlayerId) =>
  roomCall("use-powerup", { powerUp, ...(targetPlayerId ? { targetPlayerId } : {}) }).then((data) => {
    if (powerUp === "double_points") patchGame((g) => (g.question ? { question: { ...g.question, doublePointsActive: true } } : {}))
    return data
  })
export const clearNotice = () => set({ notice: null })

export function useRoom() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
  )
}

/** Plain-language copy for socket error codes (SPEC §1 standard socket codes). */
export const ROOM_ERRORS = {
  AUTH_REQUIRED: "Log in to host a room.",
  UNAUTHORIZED: "Your session expired. Log in again.",
  ROOM_NOT_FOUND: "No room with that code. Check it with the host.",
  ROOM_FULL: "That room is full. Ask the host to raise the player limit.",
  GAME_ALREADY_STARTED: "That game has already started. Catch the next one.",
  NOT_HOST: "Only the host can do that.",
  INVALID_PHASE: "That can't be changed right now.",
  INVALID_TEAM: "That team doesn't exist.",
  INSUFFICIENT_PLAYERS: "Each team needs at least one player before you start.",
  PLAYER_NOT_FOUND: "You're no longer in that room. Join again with the code.",
  ALREADY_ANSWERED: "Your answer is already locked in.",
  NOT_YOUR_TURN: "It's your teammate's turn on this one.",
  POWERUP_NOT_OWNED: "That power-up is already used up.",
  INVALID_TARGET: "Pick another player for that power-up.",
  NO_POINTS_TO_STEAL: "They didn't score last round, so there's nothing to steal.",
  NETWORK_ERROR: "Can't reach the game server. Check your connection.",
  TIMEOUT: "The server took too long to answer. Try again.",
}
export const roomError = (err) => ROOM_ERRORS[err?.code] ?? "Something went wrong. Try again."
