const mongoose = require('mongoose');
const Quiz = require('../models/Quiz');
const AppError = require('../utils/AppError');
const { persistGameResult } = require('../services/persistGameResult');

const MAX_DISPLAY_NAME_LENGTH = 32;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validatePlayerId(playerId) {
  if (typeof playerId !== 'string' || !playerId.trim() || playerId.trim().length > 100) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A valid playerId is required.');
  }
  return playerId.trim();
}

function validateDisplayName(displayName, fallback = null) {
  const raw =
    typeof displayName === 'string' && displayName.trim().length > 0
      ? displayName.trim()
      : fallback;

  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A non-empty displayName is required.');
  }
  const trimmed = raw.trim();
  if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `displayName must be at most ${MAX_DISPLAY_NAME_LENGTH} characters.`
    );
  }
  return trimmed;
}

function respondOk(ack, data) {
  if (typeof ack === 'function') {
    ack({ ok: true, data });
  }
}

function respondError(socket, ack, err) {
  const isOperational = err instanceof AppError;
  const code = isOperational ? err.code : 'INTERNAL_ERROR';
  const message = isOperational ? err.message : 'An unexpected error occurred.';

  if (!isOperational) {
    console.error('[socket] Unexpected handler error:', err);
  }

  if (typeof ack === 'function') {
    ack({ ok: false, error: { code, message } });
  } else {
    socket.emit('room-error', { code, message });
  }
}

function registerSocketHandlers(io, roomManager, options = {}) {
  const saveGameResult = options.persistGameResult || persistGameResult;

  function emitPersonalizedRoomState(room, excludePlayerId = null) {
    for (const player of Object.values(room.players)) {
      if (!player.connected || !player.socketId) {
        continue;
      }
      if (excludePlayerId && player.playerId === excludePlayerId) {
        continue;
      }
      io.to(player.socketId).emit(
        'room-state',
        roomManager.buildClientSnapshot(room, player.playerId)
      );
    }
  }

  function emitQuestionStarted(room) {
    for (const player of Object.values(room.players)) {
      if (!player.connected || !player.socketId) {
        continue;
      }
      io.to(player.socketId).emit(
        'question-started',
        roomManager.buildQuestionStartedPayload(room, player.playerId)
      );
    }
  }

  function detachRoomSockets(room) {
    for (const player of Object.values(room.players)) {
      if (!player.socketId) {
        continue;
      }
      const memberSocket = io.sockets.sockets.get(player.socketId);
      if (memberSocket) {
        memberSocket.leave(room.roomCode);
        if (memberSocket.data.roomCode === room.roomCode) {
          memberSocket.data.roomCode = null;
          memberSocket.data.playerId = null;
        }
      }
    }
  }

  async function finishGame(room) {
    if (room.isFinishing || room.phase === 'finished') {
      return;
    }
    room.isFinishing = true;
    roomManager.clearRoomTimers(room);

    try {
      const finalPayload = await saveGameResult(room);
      room.phase = 'finished';
      room.questionEndsAt = null;
      room.resultId = finalPayload.resultId;

      io.to(room.roomCode).emit('game-finished', finalPayload);
    } catch (err) {
      console.error('[socket] Failed to persist GameResult:', err);
      io.to(room.roomCode).emit('room-error', {
        code: 'INTERNAL_ERROR',
        message: 'Failed to save game results.',
      });
    } finally {
      detachRoomSockets(room);
      roomManager.deleteRoom(room.roomCode);
    }
  }

  function startNextQuestionOrFinish(room) {
    if (!roomManager.getRoom(room.roomCode)) {
      return;
    }

    const { finished } = roomManager.beginNextQuestion(room);
    if (finished) {
      finishGame(room);
      return;
    }

    emitQuestionStarted(room);

    if (room.settings.timeLimitSec != null) {
      const questionIndex = room.currentQuestionIndex;
      room.timers.questionTimer = setTimeout(() => {
        if (room.phase === 'question' && room.currentQuestionIndex === questionIndex) {
          revealAndScheduleNext(room);
        }
      }, room.settings.timeLimitSec * 1000);
    }

    if (roomManager.shouldAutoReveal(room)) {
      revealAndScheduleNext(room);
    }
  }

  function revealAndScheduleNext(room) {
    if (!roomManager.getRoom(room.roomCode)) {
      return;
    }

    const revealOutcome = roomManager.revealCurrentQuestion(room);
    if (!revealOutcome) {
      return;
    }

    const { revealPayload, earnedPowerUps } = revealOutcome;
    io.to(room.roomCode).emit('question-revealed', revealPayload);

    for (const earned of earnedPowerUps) {
      const recipient = room.players[earned.playerId];
      if (recipient?.connected && recipient.socketId) {
        io.to(recipient.socketId).emit('powerup-earned', {
          powerUp: earned.powerUp,
          inventory: earned.inventory,
        });
      }
    }

    if (room.settings.mode === 'party' || room.settings.mode === 'team_battle') {
      const revealedIndex = room.currentQuestionIndex;
      room.timers.revealTimer = setTimeout(() => {
        if (room.phase === 'reveal' && room.currentQuestionIndex === revealedIndex) {
          startNextQuestionOrFinish(room);
        }
      }, roomManager.revealDurationMs);
    }
  }

  function handleGraceExpiry(roomCode, playerId) {
    const outcome = roomManager.expireDisconnectedPlayer(roomCode, playerId);
    if (!outcome) {
      return;
    }

    const { room, newHostPlayerId, shouldDeleteRoom, shouldRevealNow } = outcome;

    io.to(roomCode).emit('player-left', {
      playerId,
      temporary: false,
    });

    if (shouldDeleteRoom) {
      return;
    }

    if (newHostPlayerId) {
      io.to(roomCode).emit('host-changed', { newHostPlayerId });
    }

    if (shouldRevealNow) {
      revealAndScheduleNext(room);
    }
  }

  function requireCallerInRoom(socket, payload) {
    const body = isPlainObject(payload) ? payload : {};
    const roomCode = body.roomCode || socket.data.roomCode;
    const room = roomManager.requireRoom(roomCode);
    const playerId = socket.data.playerId;

    if (!playerId || !room.players[playerId]) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'You are not in this room.');
    }

    return { body, room, playerId };
  }

  function detachStaleSocket(roomCode, previousSocketId, currentSocketId) {
    if (!previousSocketId || previousSocketId === currentSocketId) {
      return;
    }
    const staleSocket = io.sockets.sockets.get(previousSocketId);
    if (staleSocket) {
      staleSocket.leave(roomCode);
      if (staleSocket.data.roomCode === roomCode) {
        staleSocket.data.roomCode = null;
        staleSocket.data.playerId = null;
      }
    }
  }

  function bindSocketToRoom(socket, roomCode, playerId) {
    const previousCode = socket.data.roomCode;
    if (previousCode && previousCode !== roomCode) {
      socket.leave(previousCode);
    }
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.playerId = playerId;
  }

  io.on('connection', (socket) => {
    socket.on('create-room', async (payload, ack) => {
      try {
        if (!socket.data.user) {
          throw new AppError(401, 'AUTH_REQUIRED', 'Authentication is required to host a room.');
        }

        const body = isPlainObject(payload) ? payload : {};
        const { quizId, mode, timeLimitSec, maxPlayers } = body;

        if (typeof quizId !== 'string' || !mongoose.isValidObjectId(quizId)) {
          throw new AppError(400, 'VALIDATION_ERROR', 'A valid quizId is required.');
        }

        const playerId = validatePlayerId(body.playerId);
        const displayName = validateDisplayName(body.displayName, socket.data.user.username);

        const quiz = await Quiz.findById(quizId);
        if (!quiz) {
          throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
        }
        if (String(quiz.userId) !== socket.data.user.id) {
          throw new AppError(403, 'FORBIDDEN', 'You do not have permission to host this quiz.');
        }

        const room = roomManager.createRoom({
          quiz,
          hostUserId: socket.data.user.id,
          hostPlayerId: playerId,
          hostSocketId: socket.id,
          displayName,
          mode,
          timeLimitSec,
          maxPlayers,
        });

        bindSocketToRoom(socket, room.roomCode, playerId);

        respondOk(ack, {
          roomCode: room.roomCode,
          reconnectToken: room.players[playerId].reconnectToken,
          room: roomManager.buildClientSnapshot(room, playerId),
        });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('join-room', (payload, ack) => {
      try {
        const body = isPlainObject(payload) ? payload : {};
        const playerId = validatePlayerId(body.playerId);
        const displayName = validateDisplayName(
          body.displayName,
          socket.data.user ? socket.data.user.username : null
        );

        const { room, player, reconnected, previousSocketId } = roomManager.joinRoom({
          roomCode: body.roomCode,
          playerId,
          socketId: socket.id,
          userId: socket.data.user ? socket.data.user.id : null,
          displayName,
          reconnectToken: body.reconnectToken,
        });

        detachStaleSocket(room.roomCode, previousSocketId, socket.id);
        bindSocketToRoom(socket, room.roomCode, playerId);

        if (reconnected) {
          socket.to(room.roomCode).emit('player-reconnected', { playerId });
        } else {
          socket.to(room.roomCode).emit('player-joined', {
            player: roomManager.toClientPlayer(room, player),
          });
          if (room.settings.mode === 'team_battle') {
            emitPersonalizedRoomState(room, playerId);
          }
        }

        respondOk(ack, {
          reconnectToken: player.reconnectToken,
          room: roomManager.buildClientSnapshot(room, playerId),
        });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('reconnect-room', (payload, ack) => {
      try {
        const body = isPlainObject(payload) ? payload : {};
        const playerId = validatePlayerId(body.playerId);

        const { room, player, previousSocketId } = roomManager.reconnectPlayer({
          roomCode: body.roomCode,
          playerId,
          socketId: socket.id,
          userId: socket.data.user ? socket.data.user.id : null,
          reconnectToken: body.reconnectToken,
        });

        detachStaleSocket(room.roomCode, previousSocketId, socket.id);
        bindSocketToRoom(socket, room.roomCode, playerId);
        socket.to(room.roomCode).emit('player-reconnected', { playerId });

        respondOk(ack, {
          reconnectToken: player.reconnectToken,
          room: roomManager.buildClientSnapshot(room, playerId),
        });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('leave-room', (payload, ack) => {
      try {
        const { room, playerId } = requireCallerInRoom(socket, payload);
        const roomCode = room.roomCode;

        const { newHostPlayerId, relayUpdate, shouldDeleteRoom, shouldRevealNow } =
          roomManager.leaveRoom({ roomCode, playerId });

        socket.leave(roomCode);
        socket.data.roomCode = null;
        socket.data.playerId = null;

        io.to(roomCode).emit('player-left', {
          playerId,
          temporary: false,
        });

        if (!shouldDeleteRoom) {
          if (newHostPlayerId) {
            io.to(roomCode).emit('host-changed', { newHostPlayerId });
          }
          if (relayUpdate) {
            io.to(roomCode).emit('relay-turn-updated', relayUpdate);
          }
          if (shouldRevealNow) {
            revealAndScheduleNext(room);
          }
        }

        respondOk(ack, { left: true });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('update-room-settings', (payload, ack) => {
      try {
        const { body, room, playerId } = requireCallerInRoom(socket, payload);

        roomManager.updateRoomSettings({
          roomCode: room.roomCode,
          callerPlayerId: playerId,
          mode: body.mode,
          timeLimitSec: body.timeLimitSec,
          maxPlayers: body.maxPlayers,
        });

        emitPersonalizedRoomState(room);
        respondOk(ack, {
          room: roomManager.buildClientSnapshot(room, playerId),
        });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('switch-team', (payload, ack) => {
      try {
        const { body, room, playerId } = requireCallerInRoom(socket, payload);

        roomManager.switchTeam({
          roomCode: room.roomCode,
          playerId,
          teamId: body.teamId,
        });

        emitPersonalizedRoomState(room);
        respondOk(ack, {
          room: roomManager.buildClientSnapshot(room, playerId),
        });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('start-game', (payload, ack) => {
      try {
        const { room, playerId } = requireCallerInRoom(socket, payload);

        roomManager.startGame({
          roomCode: room.roomCode,
          callerPlayerId: playerId,
        });

        respondOk(ack, { started: true });
        startNextQuestionOrFinish(room);
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('submit-answer', (payload, ack) => {
      try {
        const { body, room, playerId } = requireCallerInRoom(socket, payload);

        const { answeredCount, expectedCount, shouldReveal } = roomManager.submitAnswer({
          roomCode: room.roomCode,
          playerId,
          questionId: body.questionId,
          selectedIndex: body.selectedIndex,
        });

        io.to(room.roomCode).emit('player-answered', {
          playerId,
          answeredCount,
          expectedCount,
        });

        respondOk(ack, { accepted: true });

        if (shouldReveal) {
          revealAndScheduleNext(room);
        }
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('next-question', (payload, ack) => {
      try {
        const { body, room, playerId } = requireCallerInRoom(socket, payload);

        if (room.hostPlayerId !== playerId) {
          throw new AppError(403, 'NOT_HOST', 'Only the host can control question pacing.');
        }

        const action = body.action === undefined ? 'advance' : body.action;
        if (action !== 'reveal' && action !== 'advance') {
          throw new AppError(400, 'VALIDATION_ERROR', 'action must be "reveal" or "advance".');
        }

        if (action === 'reveal') {
          if (room.settings.mode !== 'cram' || room.phase !== 'question') {
            throw new AppError(
              409,
              'INVALID_PHASE',
              'Early reveal is only allowed during an active question in Cram Mode.'
            );
          }
          respondOk(ack, { action: 'reveal' });
          revealAndScheduleNext(room);
          return;
        }

        if (room.phase !== 'reveal') {
          throw new AppError(409, 'INVALID_PHASE', 'Can only advance during the reveal phase.');
        }

        if (room.timers.revealTimer) {
          clearTimeout(room.timers.revealTimer);
          room.timers.revealTimer = null;
        }

        respondOk(ack, { action: 'advance' });
        startNextQuestionOrFinish(room);
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('use-powerup', (payload, ack) => {
      try {
        const { body, room, playerId } = requireCallerInRoom(socket, payload);

        const { activatedPayload, effect, inventory } = roomManager.usePowerUp({
          roomCode: room.roomCode,
          actorPlayerId: playerId,
          powerUp: body.powerUp,
          targetPlayerId: body.targetPlayerId,
        });

        io.to(room.roomCode).emit('powerup-activated', activatedPayload);

        if (effect) {
          const targetPlayer = room.players[effect.targetPlayerId];
          if (targetPlayer?.connected && targetPlayer.socketId) {
            io.to(targetPlayer.socketId).emit('powerup-effect', effect.payload);
          }
        }

        emitPersonalizedRoomState(room);
        respondOk(ack, { powerUp: body.powerUp, inventory });
      } catch (err) {
        respondError(socket, ack, err);
      }
    });

    socket.on('disconnect', () => {
      const roomCode = socket.data.roomCode;
      const playerId = socket.data.playerId;
      if (!roomCode || !playerId) {
        return;
      }

      const room = roomManager.getRoom(roomCode);
      if (!room) {
        return;
      }

      const outcome = roomManager.markDisconnected(
        room,
        playerId,
        socket.id,
        handleGraceExpiry
      );
      if (!outcome) {
        return;
      }

      socket.to(roomCode).emit('player-left', {
        playerId,
        temporary: true,
      });

      if (outcome.relayUpdate) {
        io.to(roomCode).emit('relay-turn-updated', outcome.relayUpdate);
      }

      if (outcome.shouldRevealNow) {
        revealAndScheduleNext(room);
      }
    });
  });
}

module.exports = {
  registerSocketHandlers,
};
