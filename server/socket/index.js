const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { RoomManager } = require('./roomManager');
const { registerSocketHandlers } = require('./handlers');

function createUnauthorizedHandshakeError(message = 'Invalid or expired authentication token.') {
  const err = new Error('UNAUTHORIZED');
  err.data = {
    code: 'UNAUTHORIZED',
    message,
  };
  return err;
}

function authenticateSocketHandshake(socket, next) {
  const token = socket.handshake?.auth?.token;

  if (token === undefined || token === null || token === '') {
    socket.data.user = null;
    return next();
  }

  if (typeof token !== 'string') {
    return next(createUnauthorizedHandshakeError());
  }

  const trimmed = token.trim();
  if (!trimmed) {
    socket.data.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(trimmed, env.JWT_SECRET);
    if (
      !decoded ||
      typeof decoded !== 'object' ||
      typeof decoded.id !== 'string' ||
      typeof decoded.username !== 'string'
    ) {
      return next(createUnauthorizedHandshakeError());
    }

    socket.data.user = {
      id: decoded.id,
      username: decoded.username,
    };
    return next();
  } catch {
    return next(createUnauthorizedHandshakeError());
  }
}

function attachSocketServer(httpServer, options = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: options.clientUrl || env.CLIENT_URL,
      credentials: true,
    },
  });

  const roomManager = options.roomManager || new RoomManager(options.roomManagerOptions);

  io.use(authenticateSocketHandshake);
  registerSocketHandlers(io, roomManager, options);

  return { io, roomManager };
}

module.exports = {
  attachSocketServer,
  authenticateSocketHandshake,
};
