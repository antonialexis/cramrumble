const crypto = require('crypto');
const AppError = require('../utils/AppError');

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

const GAME_MODES = ['cram', 'party', 'team_battle'];
const TEAM_IDS = ['red', 'blue'];
const POWER_UP_TYPES = [
  'fifty_fifty',
  'double_points',
  'scramble_options',
  'steal_points',
];

const DEFAULT_TIME_LIMIT_SEC = 20;
const MIN_TIME_LIMIT_SEC = 10;
const MAX_TIME_LIMIT_SEC = 60;

const DEFAULT_MAX_PLAYERS = 12;
const MIN_PLAYERS_LIMIT = 1;
const MIN_TEAM_BATTLE_MAX_PLAYERS = 2;
const MAX_PLAYERS_LIMIT = 20;

const MAX_POWER_UPS_PER_PLAYER = 2;
const DEFAULT_GRACE_PERIOD_MS = 60_000;
const DEFAULT_REVEAL_DURATION_MS = 5_000;
const CRAM_CORRECT_POINTS = 100;

function normalizeRoomCode(roomCode) {
  if (typeof roomCode !== 'string') {
    return '';
  }
  return roomCode.trim().toUpperCase();
}

function createEmptyRoundEffects() {
  return {
    eliminatedByPlayer: {},
    doublePointsPlayers: [],
    scrambledForPlayers: {},
  };
}

function pickRandom(items) {
  const idx = crypto.randomInt(0, items.length);
  return items[idx];
}

function generateNonIdentityPermutation() {
  const indices = [0, 1, 2, 3];
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const isIdentity = indices.every((val, idx) => val === idx);
  if (isIdentity) {
    const tmp = indices[0];
    indices[0] = indices[1];
    indices[1] = tmp;
  }
  return indices;
}

function pickTwoWrongIndices(correctIndex) {
  const wrong = [0, 1, 2, 3].filter((idx) => idx !== correctIndex);
  const dropIdx = crypto.randomInt(0, wrong.length);
  wrong.splice(dropIdx, 1);
  return wrong.sort((a, b) => a - b);
}

function createEmptyTeams() {
  return {
    red: {
      teamId: 'red',
      name: 'Red Team',
      score: 0,
      memberOrder: [],
      turnIndex: 0,
    },
    blue: {
      teamId: 'blue',
      name: 'Blue Team',
      score: 0,
      memberOrder: [],
      turnIndex: 0,
    },
  };
}

function chooseSmallerTeam(teams) {
  return teams.blue.memberOrder.length < teams.red.memberOrder.length ? 'blue' : 'red';
}

function generateReconnectToken() {
  return crypto.randomBytes(32).toString('hex');
}

function tokensMatch(expected, provided) {
  if (typeof expected !== 'string' || typeof provided !== 'string') {
    return false;
  }
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length === 0 || expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function assertReconnectAuthorized(player, reconnectToken, userId) {
  if (!tokensMatch(player.reconnectToken, reconnectToken)) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid reconnect token.');
  }
  if (player.userId != null) {
    const callerUserId = userId != null ? String(userId) : null;
    if (!callerUserId || callerUserId !== player.userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user does not match this player session.');
    }
  }
}

function createPlayerState({ playerId, socketId, userId, displayName, isHost, teamId }) {
  return {
    playerId,
    reconnectToken: generateReconnectToken(),
    socketId,
    userId: userId ?? null,
    displayName,
    isHost,
    connected: true,
    disconnectedAt: null,
    joinedAt: Date.now(),
    teamId: teamId ?? null,
    score: 0,
    lastRoundPoints: 0,
    streak: 0,
    correctCount: 0,
    totalAnswered: 0,
    powerUps: [],
    topicStats: {},
  };
}

function resolveRoomSettings(mode, timeLimitSec, maxPlayers) {
  if (!GAME_MODES.includes(mode)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `mode must be one of: ${GAME_MODES.join(', ')}.`
    );
  }

  let resolvedTimeLimit = null;
  if (mode === 'cram') {
    resolvedTimeLimit = null;
  } else if (timeLimitSec === undefined || timeLimitSec === null) {
    resolvedTimeLimit = DEFAULT_TIME_LIMIT_SEC;
  } else {
    if (
      typeof timeLimitSec !== 'number' ||
      !Number.isInteger(timeLimitSec) ||
      timeLimitSec < MIN_TIME_LIMIT_SEC ||
      timeLimitSec > MAX_TIME_LIMIT_SEC
    ) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `timeLimitSec must be an integer between ${MIN_TIME_LIMIT_SEC} and ${MAX_TIME_LIMIT_SEC}.`
      );
    }
    resolvedTimeLimit = timeLimitSec;
  }

  const minMaxPlayers = mode === 'team_battle' ? MIN_TEAM_BATTLE_MAX_PLAYERS : MIN_PLAYERS_LIMIT;
  let resolvedMaxPlayers = DEFAULT_MAX_PLAYERS;
  if (maxPlayers !== undefined && maxPlayers !== null) {
    if (
      typeof maxPlayers !== 'number' ||
      !Number.isInteger(maxPlayers) ||
      maxPlayers < minMaxPlayers ||
      maxPlayers > MAX_PLAYERS_LIMIT
    ) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `maxPlayers must be an integer between ${minMaxPlayers} and ${MAX_PLAYERS_LIMIT}.`
      );
    }
    resolvedMaxPlayers = maxPlayers;
  }

  return {
    mode,
    timeLimitSec: resolvedTimeLimit,
    maxPlayers: resolvedMaxPlayers,
  };
}

class RoomManager {
  constructor(options = {}) {
    this.rooms = new Map();
    this.gracePeriodMs = options.gracePeriodMs ?? DEFAULT_GRACE_PERIOD_MS;
    this.revealDurationMs = options.revealDurationMs ?? DEFAULT_REVEAL_DURATION_MS;
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new AppError(500, 'INTERNAL_ERROR', 'Unable to allocate a unique room code.');
  }

  getRoom(roomCode) {
    const code = normalizeRoomCode(roomCode);
    if (!code) {
      return null;
    }
    return this.rooms.get(code) || null;
  }

  requireRoom(roomCode) {
    const room = this.getRoom(roomCode);
    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', 'Room not found.');
    }
    return room;
  }

  clearRoomTimers(room) {
    if (room.timers.questionTimer) {
      clearTimeout(room.timers.questionTimer);
      room.timers.questionTimer = null;
    }
    if (room.timers.revealTimer) {
      clearTimeout(room.timers.revealTimer);
      room.timers.revealTimer = null;
    }
    for (const timer of Object.values(room.timers.disconnectTimers)) {
      clearTimeout(timer);
    }
    room.timers.disconnectTimers = {};
  }

  deleteRoom(roomCode) {
    const code = normalizeRoomCode(roomCode);
    const room = this.rooms.get(code);
    if (!room) {
      return false;
    }
    this.clearRoomTimers(room);
    this.rooms.delete(code);
    return true;
  }

  clearAll() {
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rooms.clear();
  }

  createRoom({ quiz, hostUserId, hostPlayerId, hostSocketId, displayName, mode, timeLimitSec, maxPlayers }) {
    const settings = resolveRoomSettings(mode, timeLimitSec, maxPlayers);
    const roomCode = this.generateRoomCode();

    const questions = quiz.questions.map((q) => ({
      questionId: String(q._id),
      prompt: q.prompt,
      options: [q.options[0], q.options[1], q.options[2], q.options[3]],
      correctIndex: q.correctIndex,
      topic: q.topic,
      explanation: q.explanation,
    }));

    const teams = settings.mode === 'team_battle' ? createEmptyTeams() : null;
    const hostTeamId = teams ? 'red' : null;
    if (teams) {
      teams.red.memberOrder.push(hostPlayerId);
    }

    const hostPlayer = createPlayerState({
      playerId: hostPlayerId,
      socketId: hostSocketId,
      userId: String(hostUserId),
      displayName,
      isHost: true,
      teamId: hostTeamId,
    });

    const room = {
      roomCode,
      quizId: String(quiz._id),
      quizTitle: quiz.title,
      hostPlayerId,
      hostUserId: String(hostUserId),
      phase: 'lobby',
      settings,
      questions,
      currentQuestionIndex: -1,
      questionStartedAt: null,
      questionEndsAt: null,
      startedAt: null,
      players: {
        [hostPlayerId]: hostPlayer,
      },
      teams,
      activeTurnPlayerIds: null,
      roundAnswers: {},
      roundEffects: createEmptyRoundEffects(),
      lastReveal: null,
      resultId: null,
      isFinishing: false,
      timers: {
        questionTimer: null,
        revealTimer: null,
        disconnectTimers: {},
      },
    };

    this.rooms.set(roomCode, room);
    return room;
  }

  joinRoom({ roomCode, playerId, socketId, userId, displayName, reconnectToken }) {
    const room = this.requireRoom(roomCode);

    const existing = room.players[playerId];
    if (existing) {
      assertReconnectAuthorized(existing, reconnectToken, userId);
      const previousSocketId = existing.socketId;
      this.cancelDisconnectTimer(room, playerId);
      existing.socketId = socketId;
      existing.connected = true;
      existing.disconnectedAt = null;
      if (userId != null && existing.userId == null) {
        existing.userId = String(userId);
      }
      return { room, player: existing, reconnected: true, previousSocketId };
    }

    if (room.phase !== 'lobby') {
      throw new AppError(409, 'GAME_ALREADY_STARTED', 'Cannot join a game that has already started.');
    }

    if (Object.keys(room.players).length >= room.settings.maxPlayers) {
      throw new AppError(409, 'ROOM_FULL', 'This room is full.');
    }

    let teamId = null;
    if (room.settings.mode === 'team_battle' && room.teams) {
      teamId = chooseSmallerTeam(room.teams);
      room.teams[teamId].memberOrder.push(playerId);
    }

    const player = createPlayerState({
      playerId,
      socketId,
      userId: userId != null ? String(userId) : null,
      displayName,
      isHost: false,
      teamId,
    });

    room.players[playerId] = player;
    return { room, player, reconnected: false, previousSocketId: null };
  }

  reconnectPlayer({ roomCode, playerId, socketId, userId, reconnectToken }) {
    const room = this.requireRoom(roomCode);
    const player = room.players[playerId];
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player session not found in this room.');
    }

    assertReconnectAuthorized(player, reconnectToken, userId);
    const previousSocketId = player.socketId;

    this.cancelDisconnectTimer(room, playerId);
    player.socketId = socketId;
    player.connected = true;
    player.disconnectedAt = null;

    return { room, player, previousSocketId };
  }

  cancelDisconnectTimer(room, playerId) {
    const timer = room.timers.disconnectTimers[playerId];
    if (timer) {
      clearTimeout(timer);
      delete room.timers.disconnectTimers[playerId];
    }
  }

  getConnectedPlayers(room) {
    return Object.values(room.players).filter((player) => player.connected);
  }

  transferHostIfNeeded(room, departingPlayerId) {
    if (room.hostPlayerId !== departingPlayerId) {
      return null;
    }

    const departing = room.players[departingPlayerId];
    if (departing) {
      departing.isHost = false;
    }

    const candidates = this.getConnectedPlayers(room)
      .filter((player) => player.playerId !== departingPlayerId)
      .sort((a, b) => a.joinedAt - b.joinedAt);

    if (candidates.length === 0) {
      return null;
    }

    const nextHost = candidates[0];
    nextHost.isHost = true;
    room.hostPlayerId = nextHost.playerId;
    return nextHost.playerId;
  }

  removePlayerFromTeams(room, playerId) {
    if (!room.teams) {
      return;
    }
    for (const teamId of TEAM_IDS) {
      const team = room.teams[teamId];
      const idx = team.memberOrder.indexOf(playerId);
      if (idx !== -1) {
        team.memberOrder.splice(idx, 1);
        if (team.memberOrder.length === 0) {
          team.turnIndex = 0;
        } else if (idx < team.turnIndex) {
          team.turnIndex = Math.max(0, team.turnIndex - 1);
        } else if (team.turnIndex >= team.memberOrder.length) {
          team.turnIndex = 0;
        }
      }
    }
  }

  reassignActiveRunnerOnDisconnect(room, disconnectedPlayerId) {
    if (
      room.phase !== 'question' ||
      room.settings.mode !== 'team_battle' ||
      !room.teams ||
      !room.activeTurnPlayerIds
    ) {
      return null;
    }

    const player = room.players[disconnectedPlayerId];
    const teamId = player?.teamId;
    if (!teamId || room.activeTurnPlayerIds[teamId] !== disconnectedPlayerId) {
      return null;
    }

    if (room.roundAnswers[disconnectedPlayerId]) {
      return null;
    }

    const team = room.teams[teamId];
    const nextRunnerId = this.selectNextConnectedTeammate(room, team, disconnectedPlayerId);
    room.activeTurnPlayerIds[teamId] = nextRunnerId;

    return {
      teamId,
      activePlayerId: nextRunnerId,
      activeTurnPlayerIds: { ...room.activeTurnPlayerIds },
    };
  }

  selectNextConnectedTeammate(room, team, excludePlayerId = null) {
    const count = team.memberOrder.length;
    if (count === 0) {
      return null;
    }

    const start = team.turnIndex % count;
    for (let offset = 0; offset < count; offset += 1) {
      const idx = (start + offset) % count;
      const candidateId = team.memberOrder[idx];
      if (candidateId === excludePlayerId) {
        continue;
      }
      const candidate = room.players[candidateId];
      if (candidate && candidate.connected && !room.roundAnswers[candidateId]) {
        team.turnIndex = (idx + 1) % count;
        return candidateId;
      }
    }

    return null;
  }

  leaveRoom({ roomCode, playerId }) {
    const room = this.requireRoom(roomCode);
    const player = room.players[playerId];
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found in this room.');
    }

    this.cancelDisconnectTimer(room, playerId);
    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();

    let relayUpdate = null;
    if (room.phase === 'lobby') {
      this.removePlayerFromTeams(room, playerId);
      delete room.players[playerId];
    } else {
      relayUpdate = this.reassignActiveRunnerOnDisconnect(room, playerId);
    }

    const newHostPlayerId = this.transferHostIfNeeded(room, playerId);
    const remainingConnected = this.getConnectedPlayers(room).length;
    const shouldDeleteRoom = remainingConnected === 0;
    const shouldRevealNow = !shouldDeleteRoom && this.shouldAutoReveal(room);

    if (shouldDeleteRoom) {
      this.deleteRoom(room.roomCode);
    }

    return {
      room,
      newHostPlayerId,
      relayUpdate,
      shouldDeleteRoom,
      shouldRevealNow,
    };
  }

  markDisconnected(room, playerId, socketId, onGraceExpired) {
    const player = room.players[playerId];
    if (!player || player.socketId !== socketId) {
      return null;
    }

    player.connected = false;
    player.socketId = null;
    player.disconnectedAt = Date.now();

    const relayUpdate = this.reassignActiveRunnerOnDisconnect(room, playerId);
    const shouldRevealNow =
      room.settings.mode === 'team_battle' && this.shouldAutoReveal(room);

    this.cancelDisconnectTimer(room, playerId);
    room.timers.disconnectTimers[playerId] = setTimeout(() => {
      delete room.timers.disconnectTimers[playerId];
      onGraceExpired(room.roomCode, playerId);
    }, this.gracePeriodMs);

    return {
      relayUpdate,
      shouldRevealNow,
    };
  }

  expireDisconnectedPlayer(roomCode, playerId) {
    const room = this.getRoom(roomCode);
    if (!room) {
      return null;
    }

    const player = room.players[playerId];
    if (!player || player.connected) {
      return null;
    }

    if (room.phase === 'lobby') {
      this.removePlayerFromTeams(room, playerId);
      delete room.players[playerId];
    }

    const newHostPlayerId = this.transferHostIfNeeded(room, playerId);
    const remainingConnected = this.getConnectedPlayers(room).length;
    const shouldDeleteRoom = remainingConnected === 0;
    const shouldRevealNow = !shouldDeleteRoom && this.shouldAutoReveal(room);

    if (shouldDeleteRoom) {
      this.deleteRoom(room.roomCode);
    }

    return {
      room,
      newHostPlayerId,
      shouldDeleteRoom,
      shouldRevealNow,
    };
  }

  updateRoomSettings({ roomCode, callerPlayerId, mode, timeLimitSec, maxPlayers }) {
    const room = this.requireRoom(roomCode);
    if (room.hostPlayerId !== callerPlayerId) {
      throw new AppError(403, 'NOT_HOST', 'Only the host can update room settings.');
    }
    if (room.phase !== 'lobby') {
      throw new AppError(409, 'INVALID_PHASE', 'Room settings can only be changed in the lobby.');
    }

    const nextMode = mode !== undefined ? mode : room.settings.mode;
    const nextTimeLimitInput =
      timeLimitSec !== undefined
        ? timeLimitSec
        : nextMode === 'cram'
          ? null
          : room.settings.timeLimitSec ?? DEFAULT_TIME_LIMIT_SEC;
    const nextMaxPlayersInput =
      maxPlayers !== undefined
        ? maxPlayers
        : nextMode === 'team_battle'
          ? Math.max(room.settings.maxPlayers, MIN_TEAM_BATTLE_MAX_PLAYERS)
          : room.settings.maxPlayers;

    const nextSettings = resolveRoomSettings(nextMode, nextTimeLimitInput, nextMaxPlayersInput);
    const previousMode = room.settings.mode;
    room.settings = nextSettings;

    if (previousMode !== 'team_battle' && nextMode === 'team_battle') {
      const teams = createEmptyTeams();
      const orderedPlayers = Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt);
      for (const player of orderedPlayers) {
        const teamId = chooseSmallerTeam(teams);
        player.teamId = teamId;
        teams[teamId].memberOrder.push(player.playerId);
      }
      room.teams = teams;
      room.activeTurnPlayerIds = null;
    } else if (previousMode === 'team_battle' && nextMode !== 'team_battle') {
      room.teams = null;
      room.activeTurnPlayerIds = null;
      for (const player of Object.values(room.players)) {
        player.teamId = null;
      }
    }

    return room;
  }

  switchTeam({ roomCode, playerId, teamId }) {
    const room = this.requireRoom(roomCode);
    if (room.phase !== 'lobby' || room.settings.mode !== 'team_battle' || !room.teams) {
      throw new AppError(409, 'INVALID_PHASE', 'Team switching is only allowed in a Team Battle lobby.');
    }
    if (!TEAM_IDS.includes(teamId)) {
      throw new AppError(400, 'INVALID_TEAM', 'teamId must be "red" or "blue".');
    }

    const player = room.players[playerId];
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found in this room.');
    }

    if (player.teamId !== teamId) {
      this.removePlayerFromTeams(room, playerId);
      player.teamId = teamId;
      room.teams[teamId].memberOrder.push(playerId);
    }

    return room;
  }

  startGame({ roomCode, callerPlayerId }) {
    const room = this.requireRoom(roomCode);
    if (room.hostPlayerId !== callerPlayerId) {
      throw new AppError(403, 'NOT_HOST', 'Only the host can start the game.');
    }
    if (room.phase !== 'lobby') {
      throw new AppError(409, 'INVALID_PHASE', 'Game has already started.');
    }

    const connected = this.getConnectedPlayers(room);
    if (room.settings.mode === 'team_battle') {
      const hasRed = connected.some((player) => player.teamId === 'red');
      const hasBlue = connected.some((player) => player.teamId === 'blue');
      if (!hasRed || !hasBlue) {
        throw new AppError(
          409,
          'INSUFFICIENT_PLAYERS',
          'Team Battle requires at least 1 connected player on each team.'
        );
      }
      room.teams.red.score = 0;
      room.teams.red.turnIndex = 0;
      room.teams.blue.score = 0;
      room.teams.blue.turnIndex = 0;
    } else if (connected.length < 1) {
      throw new AppError(409, 'INSUFFICIENT_PLAYERS', 'At least 1 connected player is required to start.');
    }

    for (const player of Object.values(room.players)) {
      player.score = 0;
      player.lastRoundPoints = 0;
      player.streak = 0;
      player.correctCount = 0;
      player.totalAnswered = 0;
      player.powerUps = [];
      player.topicStats = {};
    }

    room.startedAt = Date.now();
    room.currentQuestionIndex = -1;
    room.resultId = null;

    return room;
  }

  beginNextQuestion(room) {
    if (room.timers.questionTimer) {
      clearTimeout(room.timers.questionTimer);
      room.timers.questionTimer = null;
    }
    if (room.timers.revealTimer) {
      clearTimeout(room.timers.revealTimer);
      room.timers.revealTimer = null;
    }

    const nextIndex = room.currentQuestionIndex + 1;
    if (nextIndex >= room.questions.length) {
      return { finished: true, question: null };
    }

    room.currentQuestionIndex = nextIndex;
    room.phase = 'question';
    room.roundAnswers = {};
    room.roundEffects = createEmptyRoundEffects();
    room.lastReveal = null;

    const now = Date.now();
    room.questionStartedAt = now;
    room.questionEndsAt =
      room.settings.timeLimitSec != null ? now + room.settings.timeLimitSec * 1000 : null;

    if (room.settings.mode === 'team_battle' && room.teams) {
      const redRunner = this.selectNextConnectedTeammate(room, room.teams.red);
      const blueRunner = this.selectNextConnectedTeammate(room, room.teams.blue);
      room.activeTurnPlayerIds = {
        red: redRunner,
        blue: blueRunner,
      };
    } else {
      room.activeTurnPlayerIds = null;
    }

    return {
      finished: false,
      question: room.questions[nextIndex],
    };
  }

  getExpectedAnswerPlayerIds(room) {
    if (room.settings.mode === 'team_battle') {
      const ids = [];
      if (room.activeTurnPlayerIds?.red) {
        ids.push(room.activeTurnPlayerIds.red);
      }
      if (room.activeTurnPlayerIds?.blue) {
        ids.push(room.activeTurnPlayerIds.blue);
      }
      return ids;
    }

    return this.getConnectedPlayers(room).map((player) => player.playerId);
  }

  canPlayerAnswer(room, playerId) {
    if (room.phase !== 'question') {
      return false;
    }
    const player = room.players[playerId];
    if (!player || !player.connected) {
      return false;
    }
    if (room.settings.mode === 'team_battle') {
      return (
        room.activeTurnPlayerIds?.red === playerId ||
        room.activeTurnPlayerIds?.blue === playerId
      );
    }
    return true;
  }

  shouldAutoReveal(room) {
    if (room.phase !== 'question') {
      return false;
    }
    const expectedIds = this.getExpectedAnswerPlayerIds(room);
    if (expectedIds.length === 0) {
      return room.settings.mode === 'team_battle';
    }
    return expectedIds.every((id) => Boolean(room.roundAnswers[id]));
  }

  submitAnswer({ roomCode, playerId, questionId, selectedIndex }) {
    const room = this.requireRoom(roomCode);
    if (room.phase !== 'question') {
      throw new AppError(409, 'INVALID_PHASE', 'Answers can only be submitted during a question.');
    }

    const player = room.players[playerId];
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found in this room.');
    }

    const currentQuestion = room.questions[room.currentQuestionIndex];
    if (!currentQuestion || currentQuestion.questionId !== questionId) {
      throw new AppError(409, 'INVALID_PHASE', 'Submitted questionId does not match the active question.');
    }

    if (
      typeof selectedIndex !== 'number' ||
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex > 3
    ) {
      throw new AppError(400, 'VALIDATION_ERROR', 'selectedIndex must be an integer between 0 and 3.');
    }

    if (room.settings.mode === 'team_battle' && !this.canPlayerAnswer(room, playerId)) {
      throw new AppError(403, 'NOT_YOUR_TURN', 'It is not your turn to answer this question.');
    }

    if (room.roundAnswers[playerId]) {
      throw new AppError(409, 'ALREADY_ANSWERED', 'You have already answered this question.');
    }

    const submittedAt = Date.now();
    const isCorrect = selectedIndex === currentQuestion.correctIndex;

    room.roundAnswers[playerId] = {
      playerId,
      selectedIndex,
      submittedAt,
      isCorrect,
      pointsAwarded: 0,
    };

    const expectedIds = this.getExpectedAnswerPlayerIds(room);
    const expectedSet = new Set(expectedIds);
    let answeredCount = 0;
    for (const id of expectedSet) {
      if (room.roundAnswers[id]) {
        answeredCount += 1;
      }
    }

    const expectedCount = expectedIds.length;
    const shouldReveal = expectedCount > 0 && answeredCount >= expectedCount;

    return {
      room,
      answeredCount,
      expectedCount,
      shouldReveal,
    };
  }

  revealCurrentQuestion(room) {
    if (room.phase !== 'question') {
      return null;
    }

    if (room.timers.questionTimer) {
      clearTimeout(room.timers.questionTimer);
      room.timers.questionTimer = null;
    }

    room.phase = 'reveal';
    const currentQuestion = room.questions[room.currentQuestionIndex];
    const optionCounts = [0, 0, 0, 0];
    const expectedSet = new Set(this.getExpectedAnswerPlayerIds(room));
    const doublePointsSet = new Set(room.roundEffects.doublePointsPlayers);
    const totalMs =
      room.settings.timeLimitSec != null ? room.settings.timeLimitSec * 1000 : 0;

    const earnedPowerUps = [];
    const playerResults = [];

    for (const player of Object.values(room.players)) {
      const answer = room.roundAnswers[player.playerId] || null;
      if (answer) {
        optionCounts[answer.selectedIndex] += 1;
      }

      const facedQuestion = Boolean(answer) || expectedSet.has(player.playerId);
      let pointsAwarded = 0;
      let isCorrect = false;

      if (facedQuestion) {
        isCorrect = Boolean(answer && answer.isCorrect);
        player.totalAnswered += 1;

        if (!player.topicStats[currentQuestion.topic]) {
          player.topicStats[currentQuestion.topic] = {
            topic: currentQuestion.topic,
            correct: 0,
            total: 0,
          };
        }
        player.topicStats[currentQuestion.topic].total += 1;

        if (isCorrect) {
          player.correctCount += 1;
          player.streak += 1;
          player.topicStats[currentQuestion.topic].correct += 1;

          if (room.settings.mode === 'cram') {
            pointsAwarded = CRAM_CORRECT_POINTS;
          } else {
            const remainingMs =
              room.questionEndsAt != null
                ? Math.max(0, room.questionEndsAt - answer.submittedAt)
                : 0;
            const ratio = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
            const baseSpeedScore = Math.round(500 + 500 * ratio);
            const streakBonus = Math.min(player.streak - 1, 5) * 100;
            pointsAwarded = baseSpeedScore + streakBonus;

            if (room.settings.mode === 'party' && doublePointsSet.has(player.playerId)) {
              pointsAwarded *= 2;
            }
          }

          if (
            room.settings.mode === 'party' &&
            player.streak > 0 &&
            player.streak % 2 === 0 &&
            player.powerUps.length < MAX_POWER_UPS_PER_PLAYER
          ) {
            const granted = pickRandom(POWER_UP_TYPES);
            player.powerUps.push(granted);
            earnedPowerUps.push({
              playerId: player.playerId,
              powerUp: granted,
              inventory: [...player.powerUps],
            });
          }
        } else {
          player.streak = 0;
          pointsAwarded = 0;
        }

        if (answer) {
          answer.pointsAwarded = pointsAwarded;
        }

        player.lastRoundPoints = pointsAwarded;
        player.score += pointsAwarded;

        if (room.settings.mode === 'team_battle' && room.teams && player.teamId) {
          room.teams[player.teamId].score += pointsAwarded;
        }
      } else {
        player.lastRoundPoints = 0;
      }

      playerResults.push({
        playerId: player.playerId,
        selectedIndex: answer ? answer.selectedIndex : null,
        isCorrect,
        pointsAwarded,
        totalScore: player.score,
        streak: player.streak,
      });
    }

    const teamScores =
      room.settings.mode === 'team_battle' && room.teams
        ? {
            red: room.teams.red.score,
            blue: room.teams.blue.score,
          }
        : null;

    const revealPayload = {
      questionId: currentQuestion.questionId,
      correctIndex: currentQuestion.correctIndex,
      explanation: currentQuestion.explanation,
      topic: currentQuestion.topic,
      optionCounts,
      playerResults,
      teamScores,
      isLastQuestion: room.currentQuestionIndex >= room.questions.length - 1,
    };

    room.lastReveal = revealPayload;

    return {
      revealPayload,
      earnedPowerUps,
    };
  }

  usePowerUp({ roomCode, actorPlayerId, powerUp, targetPlayerId }) {
    const room = this.requireRoom(roomCode);
    if (room.settings.mode !== 'party' || room.phase !== 'question') {
      throw new AppError(
        409,
        'INVALID_PHASE',
        'Power-ups can only be used during an active question in Party Mode.'
      );
    }

    if (!POWER_UP_TYPES.includes(powerUp)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `powerUp must be one of: ${POWER_UP_TYPES.join(', ')}.`
      );
    }

    const actor = room.players[actorPlayerId];
    if (!actor) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found in this room.');
    }

    const slot = actor.powerUps.indexOf(powerUp);
    if (slot === -1) {
      throw new AppError(409, 'POWERUP_NOT_OWNED', 'You do not own this power-up.');
    }

    const currentQuestion = room.questions[room.currentQuestionIndex];
    let activatedPayload;
    let effect = null;

    if (powerUp === 'fifty_fifty') {
      if (room.roundAnswers[actorPlayerId]) {
        throw new AppError(409, 'ALREADY_ANSWERED', 'Cannot use fifty_fifty after submitting an answer.');
      }
      const eliminatedIndices = pickTwoWrongIndices(currentQuestion.correctIndex);
      room.roundEffects.eliminatedByPlayer[actorPlayerId] = eliminatedIndices;
      activatedPayload = {
        actorPlayerId,
        powerUp,
        targetPlayerId: null,
      };
      effect = {
        targetPlayerId: actorPlayerId,
        payload: {
          powerUp: 'fifty_fifty',
          eliminatedIndices,
        },
      };
    } else if (powerUp === 'double_points') {
      if (room.roundAnswers[actorPlayerId]) {
        throw new AppError(409, 'ALREADY_ANSWERED', 'Cannot use double_points after submitting an answer.');
      }
      if (room.roundEffects.doublePointsPlayers.includes(actorPlayerId)) {
        throw new AppError(409, 'INVALID_PHASE', 'double_points is already active for this question.');
      }
      room.roundEffects.doublePointsPlayers.push(actorPlayerId);
      activatedPayload = {
        actorPlayerId,
        powerUp,
        targetPlayerId: null,
      };
    } else if (powerUp === 'scramble_options') {
      const target = targetPlayerId ? room.players[targetPlayerId] : null;
      if (!target || targetPlayerId === actorPlayerId) {
        throw new AppError(400, 'INVALID_TARGET', 'A valid opponent targetPlayerId is required.');
      }
      const optionOrder = generateNonIdentityPermutation();
      room.roundEffects.scrambledForPlayers[targetPlayerId] = optionOrder;
      activatedPayload = {
        actorPlayerId,
        powerUp,
        targetPlayerId,
      };
      effect = {
        targetPlayerId,
        payload: {
          powerUp: 'scramble_options',
          optionOrder,
          fromPlayerId: actorPlayerId,
        },
      };
    } else if (powerUp === 'steal_points') {
      const target = targetPlayerId ? room.players[targetPlayerId] : null;
      if (!target || targetPlayerId === actorPlayerId) {
        throw new AppError(400, 'INVALID_TARGET', 'A valid opponent targetPlayerId is required.');
      }
      if (!target.lastRoundPoints || target.lastRoundPoints <= 0) {
        throw new AppError(409, 'NO_POINTS_TO_STEAL', 'Target player did not score points last round.');
      }
      const stolen = Math.min(target.score, Math.round(target.lastRoundPoints * 0.2));
      if (stolen <= 0) {
        throw new AppError(409, 'NO_POINTS_TO_STEAL', 'Target player has no points to steal.');
      }
      target.score -= stolen;
      actor.score += stolen;
      activatedPayload = {
        actorPlayerId,
        powerUp,
        targetPlayerId,
        pointsStolen: stolen,
        updatedScores: {
          [actorPlayerId]: actor.score,
          [targetPlayerId]: target.score,
        },
      };
    }

    actor.powerUps.splice(slot, 1);

    return {
      room,
      activatedPayload,
      effect,
      inventory: [...actor.powerUps],
    };
  }

  toClientPlayer(room, player) {
    return {
      playerId: player.playerId,
      userId: player.userId,
      displayName: player.displayName,
      isHost: player.isHost,
      connected: player.connected,
      teamId: player.teamId,
      score: player.score,
      lastRoundPoints: player.lastRoundPoints,
      streak: player.streak,
      powerUps: [...player.powerUps],
      hasAnswered: Boolean(room.roundAnswers[player.playerId]),
    };
  }

  buildQuestionStartedPayload(room, recipientPlayerId) {
    const q = room.questions[room.currentQuestionIndex];
    const optionOrder = room.roundEffects.scrambledForPlayers[recipientPlayerId]
      ? [...room.roundEffects.scrambledForPlayers[recipientPlayerId]]
      : [0, 1, 2, 3];

    return {
      questionId: q.questionId,
      index: room.currentQuestionIndex,
      total: room.questions.length,
      prompt: q.prompt,
      options: [...q.options],
      topic: q.topic,
      endsAt: room.questionEndsAt,
      canAnswer: this.canPlayerAnswer(room, recipientPlayerId),
      activeTurnPlayerIds: room.activeTurnPlayerIds ? { ...room.activeTurnPlayerIds } : null,
      optionOrder,
    };
  }

  buildClientSnapshot(room, recipientPlayerId) {
    const players = Object.values(room.players)
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((player) => this.toClientPlayer(room, player));

    const teams = room.teams
      ? {
          red: {
            teamId: 'red',
            name: room.teams.red.name,
            score: room.teams.red.score,
            memberOrder: [...room.teams.red.memberOrder],
          },
          blue: {
            teamId: 'blue',
            name: room.teams.blue.name,
            score: room.teams.blue.score,
            memberOrder: [...room.teams.blue.memberOrder],
          },
        }
      : null;

    let currentQuestion = null;
    if (room.phase === 'question' && room.currentQuestionIndex >= 0) {
      const q = room.questions[room.currentQuestionIndex];
      const eliminated = room.roundEffects.eliminatedByPlayer[recipientPlayerId] || [];
      const optionOrder = room.roundEffects.scrambledForPlayers[recipientPlayerId] || [0, 1, 2, 3];
      currentQuestion = {
        questionId: q.questionId,
        index: room.currentQuestionIndex,
        total: room.questions.length,
        prompt: q.prompt,
        options: [...q.options],
        topic: q.topic,
        endsAt: room.questionEndsAt,
        canAnswer: this.canPlayerAnswer(room, recipientPlayerId),
        eliminatedIndices: [...eliminated],
        optionOrder: [...optionOrder],
        doublePointsActive: room.roundEffects.doublePointsPlayers.includes(recipientPlayerId),
      };
    }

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
      players,
      teams,
      activeTurnPlayerIds: room.activeTurnPlayerIds ? { ...room.activeTurnPlayerIds } : null,
      currentQuestion,
      lastReveal: room.phase === 'reveal' ? room.lastReveal : null,
      resultId: room.resultId,
    };
  }
}

module.exports = {
  RoomManager,
  GAME_MODES,
  TEAM_IDS,
  POWER_UP_TYPES,
  ROOM_CODE_ALPHABET,
  DEFAULT_GRACE_PERIOD_MS,
  DEFAULT_REVEAL_DURATION_MS,
  normalizeRoomCode,
};
