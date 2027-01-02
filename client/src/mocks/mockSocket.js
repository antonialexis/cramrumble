/**
 * In-browser stand-in for the Socket.io server (SPEC §3, §5), used when the
 * real one isn't running. Rooms live in localStorage and every change is
 * announced on a BroadcastChannel, so a host tab and player tabs on the same
 * browser play together. A freshly hosted room also gets a few sample players
 * who drop in over the first seconds and then answer, earn and use power-ups.
 *
 * Answer keys are stored with the room (the "server" side) and only leave it
 * in `question-revealed`, as SPEC §3 requires.
 */
import { mockQuizForRoom, mockSaveResult, mockSocketUser } from "./mockApi"

const ROOMS_KEY = "cramrumble.mock.rooms"
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("cramrumble-mock-rooms") : null
const GRACE_MS = 60_000
const REVEAL_HOLD_MS = 5_000 // SPEC §5.4 B: party / team battle auto-advance after 5s
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const SAMPLE_PLAYERS = ["Mara", "Leo", "Priya", "Jun", "Ines"]
const POWER_UPS = ["fifty_fifty", "double_points", "scramble_options", "steal_points"]

/** A standing practice room: anyone can join CRAM42 and play a Party game against sample players. */
export const DEMO_ROOM_CODE = "CRAM42"
const DEMO_QUIZ_ID = "65b000000000000000000021"
const DEMO_START_MS = 8_000

const local = new Set() // MockSocket instances in this tab

function readRooms() {
  try {
    return JSON.parse(localStorage.getItem(ROOMS_KEY) ?? "{}")
  } catch {
    return {}
  }
}
const writeRooms = (rooms) => localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms))

function mutate(code, fn) {
  const rooms = readRooms()
  const room = rooms[code]
  if (!room) return null
  const result = fn(room)
  if (room.deleted) delete rooms[code]
  writeRooms(rooms)
  return result
}

const fail = (code, message) => {
  const err = new Error(message)
  err.code = code
  throw err
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const isSample = (id) => id.startsWith("sample-")

function makeCode(rooms) {
  for (;;) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("")
    if (!rooms[code]) return code
  }
}

const clampTime = (t) => (t == null ? 20 : Math.min(60, Math.max(10, Math.round(t))))
const emptyEffects = () => ({ eliminatedByPlayer: {}, doublePointsPlayers: [], scrambledForPlayers: {} })

function freshPlayer({ playerId, userId, displayName, isHost }) {
  return {
    playerId,
    reconnectToken: crypto.randomUUID(),
    userId: userId ?? null,
    displayName,
    isHost,
    connected: true,
    disconnectedAt: null,
    joinedAt: Date.now(),
    teamId: null,
    score: 0,
    lastRoundPoints: 0,
    streak: 0,
    correctCount: 0,
    totalAnswered: 0,
    powerUps: [],
    topicStats: {},
  }
}

/** Joining players go to the smaller team (tie → red). */
function smallerTeam(room) {
  const n = (t) => room.teams[t].memberOrder.length
  return n("blue") < n("red") ? "blue" : "red"
}

function setTeams(room) {
  if (room.settings.mode !== "team_battle") {
    room.teams = null
    room.activeTurnPlayerIds = null
    Object.values(room.players).forEach((p) => (p.teamId = null))
    return
  }
  room.teams = {
    red: { teamId: "red", name: "Red Team", score: 0, memberOrder: [], turnIndex: 0 },
    blue: { teamId: "blue", name: "Blue Team", score: 0, memberOrder: [], turnIndex: 0 },
  }
  room.activeTurnPlayerIds = { red: null, blue: null }
  Object.values(room.players)
    .sort((a, b) => a.joinedAt - b.joinedAt)
    .forEach((p) => {
      p.teamId = smallerTeam(room)
      room.teams[p.teamId].memberOrder.push(p.playerId)
    })
}

function addToTeam(room, p) {
  if (!room.teams) return
  p.teamId = smallerTeam(room)
  room.teams[p.teamId].memberOrder.push(p.playerId)
}

function dropFromTeams(room, playerId) {
  if (!room.teams) return
  for (const t of Object.values(room.teams)) t.memberOrder = t.memberOrder.filter((id) => id !== playerId)
}

/** Next connected runner for a team, round-robin through memberOrder (SPEC §5.4 C). */
function pickRunner(room, teamId, advance) {
  const t = room.teams[teamId]
  const n = t.memberOrder.length
  if (!n) return null
  const start = advance ? t.turnIndex + 1 : t.turnIndex
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n
    if (room.players[t.memberOrder[i]]?.connected) {
      t.turnIndex = i
      return t.memberOrder[i]
    }
  }
  return null
}

/** Who the round is waiting on: active runners in team battle, every connected player otherwise. */
function expectedIds(room) {
  if (room.activeTurnPlayerIds) return Object.values(room.activeTurnPlayerIds).filter(Boolean)
  return Object.values(room.players)
    .filter((p) => p.connected)
    .map((p) => p.playerId)
}

const canAnswer = (room, id) =>
  room.activeTurnPlayerIds ? Object.values(room.activeTurnPlayerIds).includes(id) : !!room.players[id]?.connected

/** ClientRoomSnapshot (SPEC §3): no answer keys, no timers, personalised question. */
function snapshot(room, forPlayerId) {
  const q = room.phase === "question" ? room.questions[room.currentQuestionIndex] : null
  const fx = room.roundEffects ?? emptyEffects()
  return {
    roomCode: room.roomCode,
    quizId: room.quizId,
    quizTitle: room.quizTitle,
    hostPlayerId: room.hostPlayerId,
    phase: room.phase,
    settings: { ...room.settings },
    totalQuestions: room.questions.length,
    currentQuestionIndex: room.currentQuestionIndex,
    questionEndsAt: room.questionEndsAt,
    players: Object.values(room.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({
        playerId: p.playerId,
        userId: p.userId,
        displayName: p.displayName,
        isHost: p.isHost,
        connected: p.connected,
        teamId: p.teamId,
        score: p.score,
        lastRoundPoints: p.lastRoundPoints,
        streak: p.streak,
        powerUps: p.powerUps,
        hasAnswered: room.phase === "question" && !!room.roundAnswers?.[p.playerId],
      })),
    teams: room.teams
      ? Object.fromEntries(Object.entries(room.teams).map(([k, t]) => [k, { teamId: t.teamId, name: t.name, score: t.score, memberOrder: [...t.memberOrder] }]))
      : null,
    activeTurnPlayerIds: room.activeTurnPlayerIds ? { ...room.activeTurnPlayerIds } : null,
    currentQuestion: q
      ? {
          questionId: q.questionId,
          index: room.currentQuestionIndex,
          total: room.questions.length,
          prompt: q.prompt,
          options: q.options,
          topic: q.topic,
          endsAt: room.questionEndsAt,
          canAnswer: canAnswer(room, forPlayerId),
          eliminatedIndices: fx.eliminatedByPlayer[forPlayerId] ?? [],
          optionOrder: fx.scrambledForPlayers[forPlayerId] ?? [0, 1, 2, 3],
          doublePointsActive: fx.doublePointsPlayers.includes(forPlayerId),
        }
      : null,
    lastReveal: room.phase === "reveal" ? room.lastReveal : null,
    resultId: room.resultId ?? null,
  }
}

const publicPlayer = (room, id) => snapshot(room, id).players.find((p) => p.playerId === id)

/* ---------- delivery: this tab's sockets + other tabs ---------- */

function deliver(msg) {
  const rooms = readRooms()
  const room = rooms[msg.code]
  let here = false
  for (const s of local) {
    if (s.roomCode !== msg.code) continue
    here = true
    if (msg.except && s.playerId === msg.except) continue
    if (msg.only && s.playerId !== msg.only) continue
    if (msg.event === "room-state") {
      if (room?.players[s.playerId]) s.fire("room-state", snapshot(room, s.playerId))
    } else if (msg.event === "question-started") {
      if (room) s.fire("question-started", questionFor(room, s.playerId))
    } else s.fire(msg.event, msg.payload)
  }
  if (here) arm(msg.code)
}

function broadcast(code, event, payload, opts = {}) {
  const msg = { code, event, payload, ...opts }
  // Let the acknowledgement land before the broadcast, like a real round trip.
  setTimeout(() => deliver(msg), 0)
  channel?.postMessage(msg)
}

channel?.addEventListener("message", (e) => deliver(e.data))

/** `question-started` payload (SPEC §5.3): never includes correctIndex or explanation. */
function questionFor(room, playerId) {
  const s = snapshot(room, playerId).currentQuestion
  if (!s) return null
  return {
    questionId: s.questionId,
    index: s.index,
    total: s.total,
    prompt: s.prompt,
    options: s.options,
    topic: s.topic,
    endsAt: s.endsAt,
    canAnswer: s.canAnswer,
    activeTurnPlayerIds: room.activeTurnPlayerIds,
    optionOrder: [0, 1, 2, 3],
  }
}

/* ---------- the round: start → answers → reveal → next / finish ---------- */

function beginQuestion(room, index) {
  const now = Date.now()
  room.phase = "question"
  room.currentQuestionIndex = index
  room.questionStartedAt = now
  room.questionEndsAt = room.settings.timeLimitSec ? now + room.settings.timeLimitSec * 1000 : null
  room.roundAnswers = {}
  room.roundEffects = emptyEffects()
  room.lastReveal = null
  room.revealedAt = null
  if (room.teams) {
    room.activeTurnPlayerIds = {
      red: pickRunner(room, "red", index > 0),
      blue: pickRunner(room, "blue", index > 0),
    }
  }
}

/** Points for one answer (SPEC §5.4): cram is accuracy-only; party / team add speed and streak. */
function pointsFor(room, player, isCorrect, submittedAt) {
  if (!isCorrect) return 0
  if (room.settings.mode === "cram") return 100
  const totalMs = room.settings.timeLimitSec * 1000
  const remainingMs = room.questionEndsAt - submittedAt
  const streak = player.streak + 1
  let points = Math.round(500 + 500 * Math.max(0, remainingMs / totalMs)) + Math.min(streak - 1, 5) * 100
  if (room.roundEffects.doublePointsPlayers.includes(player.playerId)) points *= 2
  return points
}

/** Ends the round: scores land, streaks move, power-ups are granted. Returns what to announce. */
function reveal(room) {
  const q = room.questions[room.currentQuestionIndex]
  const expected = new Set(expectedIds(room))
  const optionCounts = [0, 0, 0, 0]
  const earned = []

  const playerResults = Object.values(room.players).map((p) => {
    const a = room.roundAnswers[p.playerId]
    if (a) optionCounts[a.selectedIndex] += 1
    const faced = !!a || expected.has(p.playerId)
    if (faced) {
      const isCorrect = !!a?.isCorrect
      p.totalAnswered += 1
      p.correctCount += isCorrect ? 1 : 0
      p.streak = isCorrect ? p.streak + 1 : 0
      p.lastRoundPoints = a?.pointsAwarded ?? 0
      p.score += p.lastRoundPoints
      if (p.teamId && room.teams) room.teams[p.teamId].score += p.lastRoundPoints
      const stat = (p.topicStats[q.topic] ??= { topic: q.topic, correct: 0, total: 0 })
      stat.total += 1
      stat.correct += isCorrect ? 1 : 0
      if (room.settings.mode === "party" && isCorrect && p.streak % 2 === 0 && p.powerUps.length < 2) {
        const powerUp = pick(POWER_UPS)
        p.powerUps.push(powerUp)
        earned.push({ playerId: p.playerId, powerUp, inventory: [...p.powerUps] })
      }
    } else {
      p.lastRoundPoints = 0
    }
    return {
      playerId: p.playerId,
      selectedIndex: a ? a.selectedIndex : null,
      isCorrect: !!a?.isCorrect,
      pointsAwarded: a?.pointsAwarded ?? 0,
      totalScore: p.score,
      streak: p.streak,
    }
  })

  room.phase = "reveal"
  room.revealedAt = Date.now()
  room.lastReveal = {
    questionId: q.questionId,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    topic: q.topic,
    optionCounts,
    playerResults,
    teamScores: room.teams ? { red: room.teams.red.score, blue: room.teams.blue.score } : null,
    isLastQuestion: room.currentQuestionIndex === room.questions.length - 1,
  }
  return { reveal: room.lastReveal, earned }
}

/** Final standings, saved like a `game_results` document (SPEC §2.4). */
function finish(room) {
  room.phase = "finished"
  room.questionEndsAt = null
  const sorted = Object.values(room.players).sort((a, b) => b.score - a.score)
  const players = sorted.map((p) => {
    const rank = sorted.findIndex((x) => x.score === p.score) + 1 // ties share a rank
    const topicStats = Object.values(p.topicStats)
    return {
      playerId: p.playerId,
      userId: p.userId,
      displayName: p.displayName,
      teamId: p.teamId,
      score: p.score,
      rank,
      correctCount: p.correctCount,
      totalAnswered: p.totalAnswered,
      accuracy: p.totalAnswered ? Math.round((p.correctCount / p.totalAnswered) * 1000) / 10 : 0,
      topicStats,
      weakTopics: topicStats.filter((t) => t.total > 0 && t.correct / t.total < 0.7).map((t) => t.topic),
    }
  })
  const teamScores = room.teams ? { red: room.teams.red.score, blue: room.teams.blue.score } : null
  const winnerTeamId = teamScores ? (teamScores.red === teamScores.blue ? null : teamScores.red > teamScores.blue ? "red" : "blue") : null
  const topTied = players.filter((p) => p.rank === 1).length > 1
  const winnerPlayerId = teamScores || topTied ? null : (players[0]?.playerId ?? null)
  room.resultId = mockSaveResult({
    roomCode: room.roomCode,
    quizId: room.quizId,
    quizTitle: room.quizTitle,
    hostUserId: room.hostUserId,
    mode: room.settings.mode,
    startedAt: new Date(room.startedAt).toISOString(),
    endedAt: new Date().toISOString(),
    winnerPlayerId,
    winnerTeamId,
    teamScores,
    players,
  })
  return { resultId: room.resultId, mode: room.settings.mode, winnerPlayerId, winnerTeamId, teamScores, leaderboard: players }
}

function announceReveal(code, out) {
  broadcast(code, "question-revealed", out.reveal)
  broadcast(code, "room-state")
  out.earned.forEach(({ playerId, powerUp, inventory }) => broadcast(code, "powerup-earned", { powerUp, inventory }, { only: playerId }))
}

function tryReveal(code, index) {
  const out = mutate(code, (room) => (room.phase === "question" && room.currentQuestionIndex === index ? reveal(room) : null))
  if (out) announceReveal(code, out)
}

/** From `reveal` to the next question, or to the final standings. */
function tryAdvance(code, index) {
  const out = mutate(code, (room) => {
    if (room.phase !== "reveal" || room.currentQuestionIndex !== index) return null
    if (index >= room.questions.length - 1) return { finished: finish(room) }
    beginQuestion(room, index + 1)
    return { next: index + 1 }
  })
  if (!out) return
  if (out.finished) {
    broadcast(code, "room-state")
    broadcast(code, "game-finished", out.finished)
  } else {
    broadcast(code, "room-state")
    broadcast(code, "question-started")
    driveSamples(code, out.next)
  }
}

/** Timers for this tab: the question clock and the 5s hold after a reveal. Safe to run in every tab. */
const armed = new Map()
function arm(code) {
  clearTimeout(armed.get(code))
  const room = readRooms()[code]
  if (!room) return
  const index = room.currentQuestionIndex
  if (room.phase === "question" && room.questionEndsAt) {
    armed.set(code, setTimeout(() => tryReveal(code, index), Math.max(0, room.questionEndsAt - Date.now()) + 60))
  } else if (room.phase === "reveal" && room.settings.mode !== "cram") {
    armed.set(code, setTimeout(() => tryAdvance(code, index), Math.max(0, room.revealedAt + REVEAL_HOLD_MS - Date.now())))
  }
}

/** Someone dropped or left mid-question: hand over relay turns, and reveal if nobody else is pending. */
function afterRosterChange(code) {
  const out = mutate(code, (room) => {
    if (room.phase !== "question") return null
    const relays = []
    if (room.activeTurnPlayerIds) {
      for (const teamId of ["red", "blue"]) {
        const active = room.activeTurnPlayerIds[teamId]
        if (!active || room.players[active]?.connected || room.roundAnswers[active]) continue
        const next = pickRunner(room, teamId, true)
        room.activeTurnPlayerIds[teamId] = next && next !== active ? next : null
        relays.push({ teamId, activePlayerId: room.activeTurnPlayerIds[teamId], activeTurnPlayerIds: { ...room.activeTurnPlayerIds } })
      }
    }
    const pending = expectedIds(room).filter((id) => !room.roundAnswers[id])
    return { relays, revealed: pending.length ? null : reveal(room) }
  })
  if (!out) return
  out.relays.forEach((r) => broadcast(code, "relay-turn-updated", r))
  if (out.relays.length) broadcast(code, "room-state")
  if (out.revealed) announceReveal(code, out.revealed)
}

/* ---------- answers and power-ups, shared by real sockets and sample players ---------- */

function submit(code, playerId, { questionId, selectedIndex }) {
  const out = mutate(code, (room) => {
    if (room.phase !== "question") fail("INVALID_PHASE", "This question is closed.")
    const q = room.questions[room.currentQuestionIndex]
    if (q.questionId !== questionId) fail("INVALID_PHASE", "That question has already moved on.")
    const p = room.players[playerId]
    if (!p) fail("PLAYER_NOT_FOUND", "You're not in this room.")
    if (!canAnswer(room, playerId)) fail("NOT_YOUR_TURN", "It's your teammate's turn.")
    if (room.roundAnswers[playerId]) fail("ALREADY_ANSWERED", "You've already answered.")
    if (![0, 1, 2, 3].includes(selectedIndex)) fail("INVALID_PHASE", "Pick one of the four answers.")
    const now = Date.now()
    if (room.questionEndsAt && now > room.questionEndsAt + 250) fail("INVALID_PHASE", "Time's up for this question.")
    const isCorrect = selectedIndex === q.correctIndex
    room.roundAnswers[playerId] = { playerId, selectedIndex, submittedAt: now, isCorrect, pointsAwarded: pointsFor(room, p, isCorrect, now) }
    const expected = expectedIds(room)
    const answeredCount = expected.filter((id) => room.roundAnswers[id]).length
    const allIn = answeredCount >= expected.length
    return { answered: { playerId, answeredCount, expectedCount: expected.length }, revealed: allIn ? reveal(room) : null }
  })
  if (!out) fail("ROOM_NOT_FOUND", "That room has closed.")
  broadcast(code, "player-answered", out.answered)
  if (out.revealed) announceReveal(code, out.revealed)
}

function nonIdentityShuffle() {
  for (;;) {
    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5)
    if (order.some((v, i) => v !== i)) return order
  }
}

function spendPowerUp(code, playerId, { powerUp, targetPlayerId }) {
  const out = mutate(code, (room) => {
    if (room.settings.mode !== "party" || room.phase !== "question") fail("INVALID_PHASE", "Power-ups work during a Party question.")
    const p = room.players[playerId]
    if (!p) fail("PLAYER_NOT_FOUND", "You're not in this room.")
    const slot = p.powerUps.indexOf(powerUp)
    if (slot === -1) fail("POWERUP_NOT_OWNED", "You don't have that power-up.")
    const targeted = powerUp === "scramble_options" || powerUp === "steal_points"
    if (!targeted && room.roundAnswers[playerId]) fail("INVALID_PHASE", "Use it before you answer.")
    const target = targeted ? room.players[targetPlayerId] : null
    if (targeted && (!target || targetPlayerId === playerId)) fail("INVALID_TARGET", "Pick another player.")
    const fx = room.roundEffects
    const q = room.questions[room.currentQuestionIndex]
    const result = { activated: { actorPlayerId: playerId, powerUp, targetPlayerId: target ? targetPlayerId : null } }

    if (powerUp === "fifty_fifty") {
      const wrong = [0, 1, 2, 3].filter((i) => i !== q.correctIndex).sort(() => Math.random() - 0.5)
      fx.eliminatedByPlayer[playerId] = wrong.slice(0, 2).sort()
      result.effect = { to: playerId, payload: { powerUp, eliminatedIndices: fx.eliminatedByPlayer[playerId] } }
    } else if (powerUp === "double_points") {
      if (!fx.doublePointsPlayers.includes(playerId)) fx.doublePointsPlayers.push(playerId)
    } else if (powerUp === "scramble_options") {
      fx.scrambledForPlayers[targetPlayerId] = nonIdentityShuffle()
      result.effect = { to: targetPlayerId, payload: { powerUp, optionOrder: fx.scrambledForPlayers[targetPlayerId], fromPlayerId: playerId } }
    } else if (powerUp === "steal_points") {
      if (!(target.lastRoundPoints > 0)) fail("NO_POINTS_TO_STEAL", "They didn't score last round.")
      const stolen = Math.min(target.score, Math.round(target.lastRoundPoints * 0.2))
      target.score -= stolen
      p.score += stolen
      result.activated.pointsStolen = stolen
      result.activated.updatedScores = { [playerId]: p.score, [targetPlayerId]: target.score }
    }
    p.powerUps.splice(slot, 1)
    return result
  })
  if (!out) fail("ROOM_NOT_FOUND", "That room has closed.")
  broadcast(code, "powerup-activated", out.activated)
  if (out.effect) broadcast(code, "powerup-effect", out.effect.payload, { only: out.effect.to })
  broadcast(code, "room-state")
}

/* ---------- grace timers, lazily: expired players are swept on every touch ---------- */

function sweep(room) {
  const now = Date.now()
  const events = []
  for (const p of Object.values(room.players)) {
    if (p.connected || now - (p.disconnectedAt ?? now) < GRACE_MS) continue
    if (room.phase === "lobby") {
      delete room.players[p.playerId]
      dropFromTeams(room, p.playerId)
      events.push(["player-left", { playerId: p.playerId, temporary: false }])
    }
    if (room.hostPlayerId === p.playerId) {
      const next = Object.values(room.players)
        .filter((x) => x.connected)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0]
      if (next) {
        if (room.players[p.playerId]) room.players[p.playerId].isHost = false
        next.isHost = true
        room.hostPlayerId = next.playerId
        events.push(["host-changed", { newHostPlayerId: next.playerId }])
      }
    }
  }
  if (!Object.values(room.players).some((p) => p.connected)) room.deleted = true
  return events
}

/* ---------- sample players, so a lone host can see the lobby fill and the game move ---------- */

function scheduleSamplePlayers(code) {
  const names = [...SAMPLE_PLAYERS].sort(() => Math.random() - 0.5).slice(0, 3)
  names.forEach((name, i) => {
    setTimeout(() => {
      const playerId = `sample-${name.toLowerCase()}-${code}`
      const joined = mutate(code, (room) => {
        if (room.phase !== "lobby" || room.players[playerId]) return null
        if (Object.keys(room.players).length >= room.settings.maxPlayers) return null
        const p = freshPlayer({ playerId, displayName: name, isHost: false })
        room.players[playerId] = p
        addToTeam(room, p)
        return publicPlayer(room, playerId)
      })
      if (!joined) return
      broadcast(code, "player-joined", { player: joined })
      broadcast(code, "room-state")
    }, 2200 + i * 2600 + Math.random() * 900)
  })
}

/** Sample players answer (about 70% right) and spend power-ups, from the tab that opened the round. */
function driveSamples(code, index) {
  const room = readRooms()[code]
  if (!room || room.phase !== "question" || room.currentQuestionIndex !== index) return
  const q = room.questions[index]
  const span = room.settings.timeLimitSec ? room.settings.timeLimitSec * 1000 : 9000
  const humans = Object.values(room.players).filter((p) => !isSample(p.playerId) && p.connected)
  for (const p of Object.values(room.players)) {
    if (!isSample(p.playerId) || !canAnswer(room, p.playerId)) continue
    if (p.powerUps.length && Math.random() < 0.6) {
      const powerUp = p.powerUps[0]
      const targets = powerUp === "steal_points" ? humans.filter((h) => h.lastRoundPoints > 0) : humans
      const targetPlayerId = pick(targets)?.playerId
      if (powerUp === "fifty_fifty" || powerUp === "double_points" || targetPlayerId) {
        setTimeout(() => {
          try {
            spendPowerUp(code, p.playerId, { powerUp, targetPlayerId })
          } catch {
            /* round moved on or target changed: the sample just keeps it */
          }
        }, 900 + Math.random() * 1500)
      }
    }
    const right = Math.random() < 0.7
    const selectedIndex = right ? q.correctIndex : pick([0, 1, 2, 3].filter((i) => i !== q.correctIndex))
    setTimeout(
      () => {
        try {
          submit(code, p.playerId, { questionId: q.questionId, selectedIndex })
        } catch {
          /* already revealed */
        }
      },
      span * (0.2 + Math.random() * 0.6),
    )
  }
}

function newRoom({ roomCode, quiz, host, hostUserId, mode, timeLimitSec }) {
  const room = {
    roomCode,
    quizId: quiz._id,
    quizTitle: quiz.title,
    hostPlayerId: host.playerId,
    hostUserId,
    phase: "lobby",
    settings: { mode, timeLimitSec: mode === "cram" ? null : clampTime(timeLimitSec), maxPlayers: 12 },
    questions: quiz.questions.map((q) => ({
      questionId: q._id,
      prompt: q.prompt,
      options: q.options,
      correctIndex: q.correctIndex,
      topic: q.topic,
      explanation: q.explanation,
    })),
    currentQuestionIndex: -1,
    questionStartedAt: null,
    questionEndsAt: null,
    startedAt: null,
    players: { [host.playerId]: host },
    teams: null,
    activeTurnPlayerIds: null,
    roundAnswers: {},
    roundEffects: emptyEffects(),
    lastReveal: null,
    revealedAt: null,
    resultId: null,
  }
  setTeams(room)
  return room
}

function startRoom(code, byPlayerId) {
  const ok = mutate(code, (room) => {
    if (room.hostPlayerId !== byPlayerId) fail("NOT_HOST", "Only the host can start.")
    if (room.phase !== "lobby") fail("INVALID_PHASE", "The game has already started.")
    const connected = Object.values(room.players).filter((p) => p.connected)
    if (room.teams) {
      const has = (t) => connected.some((p) => p.teamId === t)
      if (!has("red") || !has("blue")) fail("INSUFFICIENT_PLAYERS", "Each team needs at least one player.")
      room.teams.red.turnIndex = 0
      room.teams.blue.turnIndex = 0
    } else if (!connected.length) fail("INSUFFICIENT_PLAYERS", "Nobody is here to play.")
    room.startedAt = Date.now()
    // Rooms saved by an older mock lack the per-game stats.
    for (const p of Object.values(room.players)) Object.assign(p, { correctCount: 0, totalAnswered: 0, topicStats: {}, score: 0, streak: 0, lastRoundPoints: 0, powerUps: [] })
    beginQuestion(room, 0)
    return true
  })
  if (!ok) fail("ROOM_NOT_FOUND", "That room has closed.")
  broadcast(code, "room-state")
  broadcast(code, "question-started")
  // Give everyone's 3-2-1 a head start before the samples begin answering.
  setTimeout(() => driveSamples(code, 0), 400)
}

/** CRAM42: (re)open the practice room with a sample host and two sample players. */
async function ensureDemoRoom() {
  const existing = readRooms()[DEMO_ROOM_CODE]
  const humansIn = existing && Object.values(existing.players).some((p) => p.connected && !isSample(p.playerId))
  if (existing && existing.phase !== "finished" && (existing.phase === "lobby" || humansIn)) return
  const quiz = await mockQuizForRoom(DEMO_QUIZ_ID)
  if (!quiz) return
  const host = freshPlayer({ playerId: `sample-mara-${DEMO_ROOM_CODE}`, displayName: "Mara", isHost: true })
  const room = newRoom({ roomCode: DEMO_ROOM_CODE, quiz, host, hostUserId: quiz.userId, mode: "party", timeLimitSec: 20 })
  ;["Leo", "Priya"].forEach((name, i) => {
    const p = freshPlayer({ playerId: `sample-${name.toLowerCase()}-${DEMO_ROOM_CODE}`, displayName: name, isHost: false })
    p.joinedAt += i + 1
    room.players[p.playerId] = p
  })
  const rooms = readRooms()
  rooms[DEMO_ROOM_CODE] = room
  writeRooms(rooms)
}

/** The sample host starts the practice game a few seconds after someone real joins. */
function scheduleDemoStart() {
  setTimeout(() => {
    const room = readRooms()[DEMO_ROOM_CODE]
    if (!room || room.phase !== "lobby" || !isSample(room.hostPlayerId)) return
    try {
      startRoom(DEMO_ROOM_CODE, room.hostPlayerId)
    } catch {
      /* someone left in the meantime */
    }
  }, DEMO_START_MS)
}

/* ---------- event handlers (each returns the ack data or throws { code }) ---------- */

const handlers = {
  async "create-room"(s, { quizId, playerId, displayName, mode, timeLimitSec }) {
    if (!s.user) fail("AUTH_REQUIRED", "Log in to host a room.")
    if (!["cram", "party", "team_battle"].includes(mode)) fail("INVALID_PHASE", "Unknown mode.")
    const quiz = await mockQuizForRoom(quizId)
    if (!quiz || quiz.userId !== s.user.id) fail("ROOM_NOT_FOUND", "That quiz isn't in your library.")
    const rooms = readRooms()
    const roomCode = makeCode(rooms)
    const host = freshPlayer({ playerId, userId: s.user.id, displayName: displayName?.trim() || s.user.username, isHost: true })
    const room = newRoom({ roomCode, quiz, host, hostUserId: s.user.id, mode, timeLimitSec })
    rooms[roomCode] = room
    writeRooms(rooms)
    s.join(roomCode, playerId)
    scheduleSamplePlayers(roomCode)
    return { roomCode, reconnectToken: host.reconnectToken, room: snapshot(room, playerId) }
  },

  async "join-room"(s, { roomCode, playerId, displayName, reconnectToken }) {
    const code = String(roomCode ?? "").toUpperCase()
    if (code === DEMO_ROOM_CODE) await ensureDemoRoom()
    let rejoined = false
    const result = mutate(code, (room) => {
      const events = sweep(room)
      if (room.deleted) return { gone: true }
      const existing = room.players[playerId]
      if (existing) {
        if (!reconnectToken || existing.reconnectToken !== reconnectToken) {
          fail("UNAUTHORIZED", "Invalid reconnect token.")
        }
        if (existing.userId != null && s.user?.id !== existing.userId) {
          fail("UNAUTHORIZED", "Authenticated user does not match this player session.")
        }
        existing.connected = true
        existing.disconnectedAt = null
        rejoined = true
        return { room: snapshot(room, playerId), reconnectToken: existing.reconnectToken, events }
      }
      if (room.phase !== "lobby") fail("GAME_ALREADY_STARTED", "This game has already started.")
      if (Object.keys(room.players).length >= room.settings.maxPlayers) fail("ROOM_FULL", "This room is full.")
      const p = freshPlayer({ playerId, userId: s.user?.id, displayName: String(displayName ?? "").trim().slice(0, 24) || "Guest", isHost: false })
      room.players[playerId] = p
      addToTeam(room, p)
      return { room: snapshot(room, playerId), reconnectToken: p.reconnectToken, player: publicPlayer(room, playerId), events }
    })
    if (!result || result.gone) fail("ROOM_NOT_FOUND", "No room with that code.")
    s.join(code, playerId)
    result.events.forEach(([e, p]) => broadcast(code, e, p))
    if (rejoined) broadcast(code, "player-reconnected", { playerId }, { except: playerId })
    else broadcast(code, "player-joined", { player: result.player }, { except: playerId })
    broadcast(code, "room-state", undefined, { except: playerId })
    if (code === DEMO_ROOM_CODE && !rejoined) scheduleDemoStart()
    return { reconnectToken: result.reconnectToken, room: result.room }
  },

  "reconnect-room"(s, { roomCode, playerId, reconnectToken }) {
    const code = String(roomCode ?? "").toUpperCase()
    const result = mutate(code, (room) => {
      const p = room.players[playerId]
      if (!p) return { missing: true }
      const expired = !p.connected && Date.now() - p.disconnectedAt >= GRACE_MS
      if (expired) return { missing: true }
      if (!reconnectToken || p.reconnectToken !== reconnectToken) {
        fail("UNAUTHORIZED", "Invalid reconnect token.")
      }
      if (p.userId != null && s.user?.id !== p.userId) {
        fail("UNAUTHORIZED", "Authenticated user does not match this player session.")
      }
      p.connected = true
      p.disconnectedAt = null
      return { room: snapshot(room, playerId), reconnectToken: p.reconnectToken }
    })
    if (!result) fail("ROOM_NOT_FOUND", "That room has closed.")
    if (result.missing) fail("PLAYER_NOT_FOUND", "You're no longer in that room.")
    s.join(code, playerId)
    broadcast(code, "player-reconnected", { playerId }, { except: playerId })
    return { reconnectToken: result.reconnectToken, room: result.room }
  },

  "leave-room"(s, { roomCode }) {
    const code = String(roomCode ?? "").toUpperCase()
    const { playerId } = s
    const events = mutate(code, (room) => {
      const p = room.players[playerId]
      if (!p) return []
      const out = [["player-left", { playerId, temporary: false }]]
      if (room.phase === "lobby") {
        delete room.players[playerId]
        dropFromTeams(room, playerId)
      } else {
        p.connected = false
        p.disconnectedAt = Date.now()
      }
      if (room.hostPlayerId === playerId) {
        const next = Object.values(room.players)
          .filter((x) => x.connected && x.playerId !== playerId && !isSample(x.playerId))
          .sort((a, b) => a.joinedAt - b.joinedAt)[0]
        if (next) {
          if (room.players[playerId]) room.players[playerId].isHost = false
          next.isHost = true
          room.hostPlayerId = next.playerId
          out.push(["host-changed", { newHostPlayerId: next.playerId }])
        }
      }
      // Sample players can't hold a room open on their own.
      if (!Object.values(room.players).some((x) => x.connected && !isSample(x.playerId))) room.deleted = true
      return out
    })
    s.leave()
    events?.forEach(([e, p]) => broadcast(code, e, p))
    if (events?.length) {
      broadcast(code, "room-state")
      afterRosterChange(code)
    }
    return {}
  },

  "update-room-settings"(s, { roomCode, mode, timeLimitSec, maxPlayers }) {
    const code = String(roomCode ?? "").toUpperCase()
    const ok = mutate(code, (room) => {
      if (room.hostPlayerId !== s.playerId) fail("NOT_HOST", "Only the host can change settings.")
      if (room.phase !== "lobby") fail("INVALID_PHASE", "Settings are locked once the game starts.")
      const before = room.settings.mode
      if (mode !== undefined) {
        if (!["cram", "party", "team_battle"].includes(mode)) fail("INVALID_PHASE", "Unknown mode.")
        room.settings.mode = mode
        if (mode === "cram") room.settings.timeLimitSec = null
        else if (room.settings.timeLimitSec == null) room.settings.timeLimitSec = 20
        if (mode === "team_battle") room.settings.maxPlayers = Math.max(2, room.settings.maxPlayers)
      }
      if (timeLimitSec !== undefined && room.settings.mode !== "cram") room.settings.timeLimitSec = clampTime(timeLimitSec)
      if (maxPlayers !== undefined) {
        const min = room.settings.mode === "team_battle" ? 2 : 1
        room.settings.maxPlayers = Math.min(20, Math.max(min, Math.round(maxPlayers)))
      }
      if ((before === "team_battle") !== (room.settings.mode === "team_battle")) setTeams(room)
      return true
    })
    if (!ok) fail("ROOM_NOT_FOUND", "That room has closed.")
    broadcast(code, "room-state")
    return {}
  },

  "switch-team"(s, { roomCode, teamId }) {
    const code = String(roomCode ?? "").toUpperCase()
    const ok = mutate(code, (room) => {
      if (room.phase !== "lobby") fail("INVALID_PHASE", "Teams are locked once the game starts.")
      if (!room.teams || !["red", "blue"].includes(teamId)) fail("INVALID_TEAM", "That team doesn't exist.")
      const p = room.players[s.playerId]
      if (!p) fail("PLAYER_NOT_FOUND", "You're not in this room.")
      if (p.teamId === teamId) return true
      dropFromTeams(room, p.playerId)
      p.teamId = teamId
      room.teams[teamId].memberOrder.push(p.playerId)
      return true
    })
    if (!ok) fail("ROOM_NOT_FOUND", "That room has closed.")
    broadcast(code, "room-state")
    return {}
  },

  "start-game"(s, { roomCode }) {
    startRoom(String(roomCode ?? "").toUpperCase(), s.playerId)
    return {}
  },

  "submit-answer"(s, { roomCode, questionId, selectedIndex }) {
    submit(String(roomCode ?? "").toUpperCase(), s.playerId, { questionId, selectedIndex })
    return { accepted: true }
  },

  "next-question"(s, { roomCode, action = "advance" }) {
    const code = String(roomCode ?? "").toUpperCase()
    const room = readRooms()[code]
    if (!room) fail("ROOM_NOT_FOUND", "That room has closed.")
    if (room.hostPlayerId !== s.playerId) fail("NOT_HOST", "Only the host can move the game on.")
    if (action === "reveal") {
      if (room.settings.mode !== "cram" || room.phase !== "question") fail("INVALID_PHASE", "Only Cram answers can be revealed early.")
      tryReveal(code, room.currentQuestionIndex)
    } else {
      if (room.phase !== "reveal") fail("INVALID_PHASE", "Reveal the answer first.")
      tryAdvance(code, room.currentQuestionIndex)
    }
    return {}
  },

  "use-powerup"(s, { roomCode, powerUp, targetPlayerId }) {
    spendPowerUp(String(roomCode ?? "").toUpperCase(), s.playerId, { powerUp, targetPlayerId })
    return {}
  },
}

/** Socket.io-client lookalike: on / off / emit(event, payload, ack) / disconnect. */
class MockSocket {
  constructor(token) {
    this.user = mockSocketUser(token)
    this.listeners = new Map()
    this.connected = false
    this.roomCode = null
    this.playerId = null
    this.id = `mock-${Math.random().toString(36).slice(2, 10)}`
    local.add(this)
    this.onHide = () => this.dropConnection()
    window.addEventListener("pagehide", this.onHide)
    setTimeout(() => {
      this.connected = true
      this.fire("connect")
    }, 40)
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event).add(fn)
    return this
  }

  off(event, fn) {
    if (fn) this.listeners.get(event)?.delete(fn)
    else this.listeners.delete(event)
    return this
  }

  fire(event, payload) {
    this.listeners.get(event)?.forEach((fn) => fn(payload))
  }

  emit(event, payload = {}, ack) {
    const handler = handlers[event]
    const reply = (res) => setTimeout(() => ack?.(res), 90 + Math.random() * 140)
    if (!handler) return reply({ ok: false, error: { code: "INVALID_PHASE", message: `Mock server has no "${event}" handler.` } })
    Promise.resolve()
      .then(() => handler(this, payload))
      .then(
        (data) => reply({ ok: true, data }),
        (err) => {
          const error = { code: err.code ?? "ROOM_NOT_FOUND", message: err.message }
          if (ack) reply({ ok: false, error })
          else this.fire("room-error", error)
        },
      )
    return this
  }

  join(code, playerId) {
    this.roomCode = code
    this.playerId = playerId
    arm(code)
  }

  leave() {
    this.roomCode = null
  }

  /** Tab closing or socket dropped: the player gets the 60s grace period (SPEC §3). */
  dropConnection() {
    const { roomCode: code, playerId } = this
    if (!code || !playerId) return
    const ok = mutate(code, (room) => {
      const p = room.players[playerId]
      if (!p) return false
      p.connected = false
      p.disconnectedAt = Date.now()
      return true
    })
    if (ok) {
      broadcast(code, "player-left", { playerId, temporary: true })
      broadcast(code, "room-state")
      afterRosterChange(code)
    }
  }

  disconnect() {
    this.dropConnection()
    this.connected = false
    local.delete(this)
    window.removeEventListener("pagehide", this.onHide)
    this.fire("disconnect", "io client disconnect")
    this.listeners.clear()
  }
}

export const createMockSocket = (token) => new MockSocket(token)
