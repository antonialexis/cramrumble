const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (
      !decoded ||
      typeof decoded !== 'object' ||
      typeof decoded.id !== 'string' ||
      typeof decoded.username !== 'string'
    ) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token.'));
    }

    req.user = {
      id: decoded.id,
      username: decoded.username,
    };

    return next();
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.'));
  }
}

module.exports = requireAuth;
