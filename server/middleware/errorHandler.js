const AppError = require('../utils/AppError');
const env = require('../config/env');

function extractDuplicateField(err) {
  const keySource =
    err.keyPattern ||
    err.keyValue ||
    err.cause?.keyPattern ||
    err.cause?.keyValue;

  if (keySource && typeof keySource === 'object') {
    const fields = Object.keys(keySource);
    if (fields.length > 0) {
      return fields[0];
    }
  }

  const msg = String(err.message || '');
  const match = msg.match(/index:\s*([a-zA-Z0-9_]+)_\d+/);
  return match ? match[1] : null;
}

function notFoundHandler(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred.';

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
  } else if (
    (err instanceof SyntaxError && err.status === 400 && 'body' in err) ||
    err.type === 'entity.parse.failed'
  ) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Invalid JSON payload.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    const messages = Object.values(err.errors || {})
      .map((e) => e.message)
      .filter(Boolean);
    message = messages.length > 0 ? messages.join('; ') : 'Validation failed.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = `Invalid ${err.path || 'field'} value.`;
  } else if (err.code === 11000 || err.cause?.code === 11000) {
    const duplicateField = extractDuplicateField(err);
    if (duplicateField === 'email') {
      statusCode = 409;
      code = 'EMAIL_TAKEN';
      message = 'Email is already registered.';
    } else if (duplicateField === 'username') {
      statusCode = 409;
      code = 'USERNAME_TAKEN';
      message = 'Username is already taken.';
    } else {
      statusCode = 400;
      code = 'VALIDATION_ERROR';
      message = duplicateField
        ? `Duplicate value for field: ${duplicateField}.`
        : 'Duplicate key error.';
    }
  } else if (
    err.name === 'JsonWebTokenError' ||
    err.name === 'TokenExpiredError' ||
    err.name === 'NotBeforeError'
  ) {
    statusCode = 401;
    code = 'UNAUTHORIZED';
    message = 'Invalid or expired authentication token.';
  } else if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      code = 'FILE_TOO_LARGE';
      message = 'Uploaded file exceeds the maximum allowed size.';
    } else {
      statusCode = 400;
      code = 'VALIDATION_ERROR';
      message = err.message || 'File upload failed.';
    }
  } else if (env.NODE_ENV !== 'test') {
    console.error('[error]', err);
  }

  return res.status(statusCode).json({
    error: {
      code,
      message,
    },
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
